//! Ring overlay window creation, monitor clamping, non-activating show, and drag-drop forwarding.

use crate::os::diagnostics::SharedDiagnostics;
use crate::os::ring_state::{FileGroup, RingHideReason};
use crate::os::settings_store::DesktopRingSettings;
use serde::Serialize;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use tauri::{
    AppHandle, DragDropEvent, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl,
    WebviewWindow, WebviewWindowBuilder, WindowEvent,
};

pub const OVERLAY_LABEL: &str = "ring-overlay";
pub const OVERLAY_LOGICAL_SIZE: f64 = 460.0;

#[derive(Default)]
pub struct OverlayRuntimeFlags {
    pub visible: AtomicBool,
    pub automatic_drag: AtomicBool,
    pub dropping: AtomicBool,
    pub post_drop_ui_active: AtomicBool,
    pub native_in_overlay: AtomicBool,
    pub native_leave_ms: AtomicU64,
    pub first_native_drag_event_ms: AtomicU64,
    pub last_native_over_ms: AtomicU64,
    pub close_generation: AtomicU64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RingOverlayShowPayload {
    pub files: Vec<String>,
    pub file_group: String,
    pub cursor_x: i32,
    pub cursor_y: i32,
    pub settings: DesktopRingSettings,
    pub preselected_tool: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayDragEventPayload {
    #[serde(rename = "type")]
    pub kind: String,
    pub paths: Option<Vec<String>>,
    pub x: Option<f64>,
    pub y: Option<f64>,
    pub raw_x: Option<f64>,
    pub raw_y: Option<f64>,
    pub scale_factor: Option<f64>,
}

fn epoch_millis() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

pub fn create_overlay_window_once(app: &AppHandle) -> Result<WebviewWindow, String> {
    if let Some(existing) = app.get_webview_window(OVERLAY_LABEL) {
        return Ok(existing);
    }

    // Native drag-drop handler is enabled by default in Tauri v2 when
    // disable_drag_drop_handler() is not called.
    let win = WebviewWindowBuilder::new(
        app,
        OVERLAY_LABEL,
        WebviewUrl::App("index.html?window=ring-overlay".into()),
    )
    .title("DropPDF Ring Overlay")
    .inner_size(OVERLAY_LOGICAL_SIZE, OVERLAY_LOGICAL_SIZE)
    .transparent(true)
    .decorations(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .shadow(false)
    .focusable(false)
    .visible(false)
    .resizable(false)
    .build()
    .map_err(|e| format!("Failed creating ring overlay window: {e}"))?;

    #[cfg(target_os = "windows")]
    apply_non_activating_styles(&win);

    let app_handle = app.clone();
    let win_clone = win.clone();
    win.on_window_event(move |event| {
        if let WindowEvent::DragDrop(drop_event) = event {
            let scale = win_clone.scale_factor().unwrap_or(1.0);
            let safe_scale = if scale.is_finite() && scale > 0.0 {
                scale
            } else {
                1.0
            };
            match drop_event {
                DragDropEvent::Enter { paths, position } => {
                    let flags = app_handle.state::<OverlayRuntimeFlags>();
                    let now = epoch_millis();
                    flags.first_native_drag_event_ms.store(now, Ordering::SeqCst);
                    flags.last_native_over_ms.store(now, Ordering::SeqCst);
                    flags.native_leave_ms.store(0, Ordering::SeqCst);
                    flags.native_in_overlay.store(true, Ordering::SeqCst);
                    let css_x = position.x / safe_scale;
                    let css_y = position.y / safe_scale;
                    if let Some(diag) = app_handle.try_state::<SharedDiagnostics>() {
                        diag.record_drag_event(
                            "enter",
                            Some([position.x, position.y]),
                            Some([css_x, css_y]),
                            Some(safe_scale),
                        );
                    }
                    let path_strings: Vec<String> = paths
                        .iter()
                        .map(|p| p.to_string_lossy().to_string())
                        .collect();
                    let _ = app_handle.emit_to(
                        OVERLAY_LABEL,
                        "droppdf://overlay-drag-event",
                        OverlayDragEventPayload {
                            kind: "enter".to_string(),
                            paths: Some(path_strings),
                            x: Some(css_x),
                            y: Some(css_y),
                            raw_x: Some(position.x),
                            raw_y: Some(position.y),
                            scale_factor: Some(safe_scale),
                        },
                    );
                }
                DragDropEvent::Over { position } => {
                    let flags = app_handle.state::<OverlayRuntimeFlags>();
                    let now = epoch_millis();
                    flags.first_native_drag_event_ms.compare_exchange(
                        0,
                        now,
                        Ordering::SeqCst,
                        Ordering::SeqCst,
                    ).ok();
                    flags.last_native_over_ms.store(now, Ordering::SeqCst);
                    flags.native_leave_ms.store(0, Ordering::SeqCst);
                    flags.native_in_overlay.store(true, Ordering::SeqCst);
                    let css_x = position.x / safe_scale;
                    let css_y = position.y / safe_scale;
                    if let Some(diag) = app_handle.try_state::<SharedDiagnostics>() {
                        diag.record_drag_event(
                            "over",
                            Some([position.x, position.y]),
                            Some([css_x, css_y]),
                            Some(safe_scale),
                        );
                    }
                    let _ = app_handle.emit_to(
                        OVERLAY_LABEL,
                        "droppdf://overlay-drag-event",
                        OverlayDragEventPayload {
                            kind: "over".to_string(),
                            paths: None,
                            x: Some(css_x),
                            y: Some(css_y),
                            raw_x: Some(position.x),
                            raw_y: Some(position.y),
                            scale_factor: Some(safe_scale),
                        },
                    );
                }
                DragDropEvent::Drop { paths, position } => {
                    // Drop ALWAYS wins: set dropping BEFORE emitting or anything else can hide.
                    // Do NOT call hide_ring here; frontend hit-tests, runs the tool, shows toast,
                    // or hides immediately when dropped outside the segments.
                    let flags = app_handle.state::<OverlayRuntimeFlags>();
                    flags.dropping.store(true, Ordering::SeqCst);
                    flags.native_leave_ms.store(0, Ordering::SeqCst);
                    flags.native_in_overlay.store(true, Ordering::SeqCst);
                    let css_x = position.x / safe_scale;
                    let css_y = position.y / safe_scale;
                    if let Some(diag) = app_handle.try_state::<SharedDiagnostics>() {
                        diag.record_drag_event(
                            "drop",
                            Some([position.x, position.y]),
                            Some([css_x, css_y]),
                            Some(safe_scale),
                        );
                    }
                    let path_strings: Vec<String> = paths
                        .iter()
                        .map(|p| p.to_string_lossy().to_string())
                        .collect();
                    let _ = app_handle.emit_to(
                        OVERLAY_LABEL,
                        "droppdf://overlay-drag-event",
                        OverlayDragEventPayload {
                            kind: "drop".to_string(),
                            paths: Some(path_strings),
                            x: Some(css_x),
                            y: Some(css_y),
                            raw_x: Some(position.x),
                            raw_y: Some(position.y),
                            scale_factor: Some(safe_scale),
                        },
                    );
                }
                DragDropEvent::Leave => {
                    let flags = app_handle.state::<OverlayRuntimeFlags>();
                    if let Some(diag) = app_handle.try_state::<SharedDiagnostics>() {
                        diag.record_drag_event("leave", None, None, Some(safe_scale));
                    }
                    // Ignore Leave while dropping or showing toast/popover.
                    if flags.dropping.load(Ordering::SeqCst)
                        || flags.post_drop_ui_active.load(Ordering::SeqCst)
                    {
                        return;
                    }
                    // Record timestamp for watcher grace period instead of hiding synchronously
                    // so a Leave firing right before Drop or before re-entering cannot cancel it.
                    flags.native_in_overlay.store(false, Ordering::SeqCst);
                    let now = epoch_millis();
                    flags.native_leave_ms.compare_exchange(
                        0,
                        now,
                        Ordering::SeqCst,
                        Ordering::SeqCst,
                    ).ok();
                    let _ = app_handle.emit_to(
                        OVERLAY_LABEL,
                        "droppdf://overlay-drag-event",
                        OverlayDragEventPayload {
                            kind: "leave".to_string(),
                            paths: None,
                            x: None,
                            y: None,
                            raw_x: None,
                            raw_y: None,
                            scale_factor: Some(safe_scale),
                        },
                    );
                }
                _ => {}
            }
        }
    });

    Ok(win)
}

#[cfg(target_os = "windows")]
fn apply_non_activating_styles(win: &WebviewWindow) {
    use raw_window_handle::{HasWindowHandle, RawWindowHandle};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, SWP_FRAMECHANGED,
        SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
        WS_EX_TRANSPARENT,
    };

    if let Ok(handle) = win.window_handle() {
        if let RawWindowHandle::Win32(win32_handle) = handle.as_raw() {
            let hwnd = HWND(win32_handle.hwnd.get() as *mut std::ffi::c_void);
            unsafe {
                let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
                // Keep WS_EX_NOACTIVATE + WS_EX_TOOLWINDOW, and explicitly strip
                // WS_EX_TRANSPARENT so the overlay accepts native OS file drops.
                let next_style = (ex_style | (WS_EX_NOACTIVATE.0 | WS_EX_TOOLWINDOW.0) as isize)
                    & !(WS_EX_TRANSPARENT.0 as isize);
                let _ = SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next_style);
                let _ = SetWindowPos(
                    hwnd,
                    None,
                    0,
                    0,
                    0,
                    0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED,
                );
            }
        }
    }
}

#[cfg(target_os = "windows")]
fn show_window_no_activate(win: &WebviewWindow) {
    use raw_window_handle::{HasWindowHandle, RawWindowHandle};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, ShowWindow, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
        SW_SHOWNOACTIVATE,
    };

    if let Ok(handle) = win.window_handle() {
        if let RawWindowHandle::Win32(win32_handle) = handle.as_raw() {
            let hwnd = HWND(win32_handle.hwnd.get() as *mut std::ffi::c_void);
            unsafe {
                let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
                let _ = SetWindowPos(
                    hwnd,
                    HWND_TOPMOST,
                    0,
                    0,
                    0,
                    0,
                    SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE,
                );
                return;
            }
        }
    }
    let _ = win.show();
}

#[cfg(not(target_os = "windows"))]
fn show_window_no_activate(win: &WebviewWindow) {
    let _ = win.show();
}

pub fn set_overlay_dropping(app: &AppHandle, dropping: bool) {
    let flags = app.state::<OverlayRuntimeFlags>();
    flags.dropping.store(dropping, Ordering::SeqCst);
    if dropping {
        flags.native_leave_ms.store(0, Ordering::SeqCst);
    }
}

pub fn set_overlay_focusable(app: &AppHandle, focusable: bool) {
    let flags = app.state::<OverlayRuntimeFlags>();
    flags.post_drop_ui_active.store(focusable, Ordering::SeqCst);
    if focusable {
        flags.native_leave_ms.store(0, Ordering::SeqCst);
    }
    if let Some(win) = app.get_webview_window(OVERLAY_LABEL) {
        let _ = win.set_focusable(focusable);
        if focusable {
            #[cfg(target_os = "windows")]
            {
                use raw_window_handle::{HasWindowHandle, RawWindowHandle};
                use windows::Win32::Foundation::HWND;
                use windows::Win32::UI::WindowsAndMessaging::{
                    GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_NOACTIVATE,
                    WS_EX_TRANSPARENT,
                };
                if let Ok(handle) = win.window_handle() {
                    if let RawWindowHandle::Win32(win32_handle) = handle.as_raw() {
                        let hwnd = HWND(win32_handle.hwnd.get() as *mut std::ffi::c_void);
                        unsafe {
                            let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
                            let next = ex_style
                                & !(WS_EX_NOACTIVATE.0 as isize)
                                & !(WS_EX_TRANSPARENT.0 as isize);
                            let _ = SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
                        }
                    }
                }
            }
            let _ = win.set_focus();
        } else {
            #[cfg(target_os = "windows")]
            apply_non_activating_styles(&win);
        }
    }
}

/// Computes physical top-left position centered on cursor (cx, cy) and clamped within
/// the monitor containing the cursor (DPI and multi-monitor safe).
fn compute_clamped_overlay_position(
    app: &AppHandle,
    win: &WebviewWindow,
    cursor_x: i32,
    cursor_y: i32,
) -> (i32, i32, u32) {
    let mut active_scale = win.scale_factor().unwrap_or(1.0);
    let mut mon_pos = (0i32, 0i32);
    let mut mon_size = (1920u32, 1080u32);

    if let Ok(monitors) = app.available_monitors() {
        let mut matched = None;
        for m in &monitors {
            let p = m.position();
            let s = m.size();
            if cursor_x >= p.x
                && cursor_x < p.x + s.width as i32
                && cursor_y >= p.y
                && cursor_y < p.y + s.height as i32
            {
                matched = Some(m);
                break;
            }
        }
        if let Some(m) = matched.or_else(|| monitors.first()) {
            active_scale = m.scale_factor();
            mon_pos = (m.position().x, m.position().y);
            mon_size = (m.size().width, m.size().height);
        }
    }

    let phys_side = (OVERLAY_LOGICAL_SIZE * active_scale).round() as u32;
    let half = (phys_side as i32) / 2;

    let min_x = mon_pos.0;
    let max_x = mon_pos.0 + (mon_size.0 as i32) - (phys_side as i32);
    let min_y = mon_pos.1;
    let max_y = mon_pos.1 + (mon_size.1 as i32) - (phys_side as i32);

    let raw_x = cursor_x - half;
    let raw_y = cursor_y - half;

    let clamped_x = if max_x >= min_x {
        raw_x.clamp(min_x, max_x)
    } else {
        min_x
    };
    let clamped_y = if max_y >= min_y {
        raw_y.clamp(min_y, max_y)
    } else {
        min_y
    };

    (clamped_x, clamped_y, phys_side)
}

pub fn show_ring_at(
    app: &AppHandle,
    cursor_x: i32,
    cursor_y: i32,
    files: Vec<String>,
    file_group: FileGroup,
    settings: DesktopRingSettings,
    preselected_tool: Option<String>,
    automatic_drag: bool,
) -> Result<(), String> {
    let win = create_overlay_window_once(app)?;
    let flags = app.state::<OverlayRuntimeFlags>();
    flags
        .automatic_drag
        .store(automatic_drag, Ordering::SeqCst);
    flags.dropping.store(false, Ordering::SeqCst);
    flags.post_drop_ui_active.store(false, Ordering::SeqCst);
    flags.native_in_overlay.store(false, Ordering::SeqCst);
    flags.native_leave_ms.store(0, Ordering::SeqCst);
    flags.first_native_drag_event_ms.store(0, Ordering::SeqCst);
    flags.last_native_over_ms.store(0, Ordering::SeqCst);
    flags.visible.store(true, Ordering::SeqCst);

    let _ = win.set_focusable(false);
    #[cfg(target_os = "windows")]
    apply_non_activating_styles(&win);

    let (pos_x, pos_y, phys_side) = compute_clamped_overlay_position(app, &win, cursor_x, cursor_y);
    let _ = win.set_size(PhysicalSize::new(phys_side, phys_side));
    let _ = win.set_position(PhysicalPosition::new(pos_x, pos_y));

    show_window_no_activate(&win);

    let payload = RingOverlayShowPayload {
        files,
        file_group: file_group.as_str().to_string(),
        cursor_x,
        cursor_y,
        settings,
        preselected_tool,
    };

    let _ = app.emit_to(OVERLAY_LABEL, "droppdf://ring-overlay-show", payload);
    Ok(())
}

pub fn hide_ring(app: &AppHandle, reason: RingHideReason) {
    let flags = app.state::<OverlayRuntimeFlags>();
    if !flags.visible.swap(false, Ordering::SeqCst) {
        return;
    }
    flags.automatic_drag.store(false, Ordering::SeqCst);
    flags.dropping.store(false, Ordering::SeqCst);
    flags.post_drop_ui_active.store(false, Ordering::SeqCst);
    flags.native_in_overlay.store(false, Ordering::SeqCst);
    flags.native_leave_ms.store(0, Ordering::SeqCst);
    flags.first_native_drag_event_ms.store(0, Ordering::SeqCst);
    flags.last_native_over_ms.store(0, Ordering::SeqCst);
    flags.close_generation.fetch_add(1, Ordering::SeqCst);
    if let Some(diagnostics) = app.try_state::<SharedDiagnostics>() {
        diagnostics.record_hide(reason.as_str());
    }
    if let Some(win) = app.get_webview_window(OVERLAY_LABEL) {
        if let Err(err) = win.set_focusable(false) {
            if let Some(diagnostics) = app.try_state::<SharedDiagnostics>() {
                diagnostics.record_error(&format!("Could not disable overlay focus: {err}"));
            }
        }
        #[cfg(target_os = "windows")]
        {
            use raw_window_handle::{HasWindowHandle, RawWindowHandle};
            use windows::Win32::Foundation::HWND;
            use windows::Win32::UI::Input::KeyboardAndMouse::ReleaseCapture;
            use windows::Win32::UI::WindowsAndMessaging::{
                SetWindowPos, ShowWindow, HWND_NOTOPMOST, SWP_NOMOVE, SWP_NOSIZE, SWP_NOACTIVATE,
                SW_HIDE,
            };
            if let Ok(handle) = win.window_handle() {
                if let RawWindowHandle::Win32(win32_handle) = handle.as_raw() {
                    let hwnd = HWND(win32_handle.hwnd.get() as *mut std::ffi::c_void);
                    unsafe {
                        let _ = ReleaseCapture();
                        let _ = SetWindowPos(
                            hwnd,
                            HWND_NOTOPMOST,
                            0,
                            0,
                            0,
                            0,
                            SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE,
                        );
                        let _ = ShowWindow(hwnd, SW_HIDE);
                    }
                }
            }
        }
        if let Err(err) = win.hide() {
            if let Some(diagnostics) = app.try_state::<SharedDiagnostics>() {
                diagnostics.record_error(&format!("Could not hide ring overlay: {err}"));
            }
        }
        let _ = app.emit_to(
            OVERLAY_LABEL,
            "droppdf://ring-overlay-hide",
            reason.as_str(),
        );
    }
}

pub fn is_cursor_inside_overlay(app: &AppHandle, cursor_x: i32, cursor_y: i32, margin_px: i32) -> bool {
    let Some(win) = app.get_webview_window(OVERLAY_LABEL) else {
        return false;
    };
    let (Ok(pos), Ok(size)) = (win.outer_position(), win.outer_size()) else {
        return false;
    };
    cursor_x >= pos.x - margin_px
        && cursor_x <= pos.x + size.width as i32 + margin_px
        && cursor_y >= pos.y - margin_px
        && cursor_y <= pos.y + size.height as i32 + margin_px
}
