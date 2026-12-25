//! Ring overlay window creation, monitor clamping, non-activating show, focus switching, and drag-drop forwarding.

use crate::os::diagnostics::SharedDiagnostics;
use crate::os::ring_state::{
    FileGroup, RingHideReason, POPOVER_INACTIVITY_TIMEOUT_MS, RESULT_AUTO_HIDE_MS,
};
use crate::os::settings_store::DesktopRingSettings;
use serde::Serialize;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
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
    pub popover_activity_ms: AtomicU64,
    pub result_shown_ms: AtomicU64,
    pub result_hovered: AtomicBool,
    pub running: AtomicBool,
    pub popup_mode: AtomicBool,
    pub extra_diag: Mutex<OverlayExtraDiagnostics>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayExtraDiagnostics {
    pub popover_state: Option<String>,
    pub focus_result: Option<String>,
    pub last_tool_option_names: Option<Vec<String>>,
    pub last_open_in_app: Option<String>,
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

pub fn sanitize_option_names(names: Vec<String>) -> Vec<String> {
    names
        .into_iter()
        .filter(|n| {
            let l = n.to_ascii_lowercase();
            !l.contains("pass") && !l.contains("pwd") && !l.contains("secret") && !l.contains("token")
        })
        .collect()
}

pub fn get_overlay_extra_diagnostics(app: &AppHandle) -> OverlayExtraDiagnostics {
    app.state::<OverlayRuntimeFlags>()
        .extra_diag
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default()
}

pub fn record_overlay_tool_option_names(app: &AppHandle, names: Vec<String>) {
    let clean = sanitize_option_names(names);
    if let Ok(mut g) = app.state::<OverlayRuntimeFlags>().extra_diag.lock() {
        g.last_tool_option_names = Some(clean);
    }
}

pub fn record_overlay_open_in_app(app: &AppHandle, tool_id: String, names: Vec<String>) {
    let clean = sanitize_option_names(names);
    if let Ok(mut g) = app.state::<OverlayRuntimeFlags>().extra_diag.lock() {
        g.last_open_in_app = Some(tool_id);
        g.last_tool_option_names = Some(clean);
    }
}

pub fn record_popover_activity(app: &AppHandle) {
    let flags = app.state::<OverlayRuntimeFlags>();
    if flags.visible.load(Ordering::SeqCst) {
        flags.popover_activity_ms.store(epoch_millis(), Ordering::SeqCst);
    }
}

pub fn set_overlay_state(app: &AppHandle, state: &str, result_hovered: bool) {
    let flags = app.state::<OverlayRuntimeFlags>();
    let now = epoch_millis();
    if let Ok(mut g) = flags.extra_diag.lock() {
        g.popover_state = Some(state.to_string());
    }
    match state {
        "popover-open" => {
            flags.dropping.store(false, Ordering::SeqCst);
            flags.running.store(false, Ordering::SeqCst);
            flags.result_shown_ms.store(0, Ordering::SeqCst);
            flags.result_hovered.store(false, Ordering::SeqCst);
            flags.post_drop_ui_active.store(true, Ordering::SeqCst);
            flags.popover_activity_ms.store(now, Ordering::SeqCst);
            flags.native_leave_ms.store(0, Ordering::SeqCst);
            spawn_popover_guard_thread(app.clone(), flags.close_generation.load(Ordering::SeqCst));
        }
        "running" => {
            flags.dropping.store(false, Ordering::SeqCst);
            flags.running.store(true, Ordering::SeqCst);
            flags.post_drop_ui_active.store(true, Ordering::SeqCst);
            flags.result_shown_ms.store(0, Ordering::SeqCst);
        }
        "result" => {
            flags.dropping.store(false, Ordering::SeqCst);
            flags.running.store(false, Ordering::SeqCst);
            flags.popover_activity_ms.store(0, Ordering::SeqCst);
            flags.post_drop_ui_active.store(true, Ordering::SeqCst);
            flags.result_hovered.store(result_hovered, Ordering::SeqCst);
            if !result_hovered {
                flags.result_shown_ms.store(now, Ordering::SeqCst);
            } else {
                flags
                    .result_shown_ms
                    .compare_exchange(0, now, Ordering::SeqCst, Ordering::SeqCst)
                    .ok();
            }
            spawn_popover_guard_thread(app.clone(), flags.close_generation.load(Ordering::SeqCst));
        }
        _ => {
            flags.running.store(false, Ordering::SeqCst);
            flags.popover_activity_ms.store(0, Ordering::SeqCst);
            flags.result_shown_ms.store(0, Ordering::SeqCst);
            flags.result_hovered.store(false, Ordering::SeqCst);
            flags.post_drop_ui_active.store(false, Ordering::SeqCst);
        }
    }
}

/// Watches for global outside mouse clicks, 60s popover inactivity timeout, and
/// 4s result auto-hide (paused on hover) without needing changes to windows_drag_watcher.rs.
#[cfg(target_os = "windows")]
fn spawn_popover_guard_thread(app: AppHandle, expected_gen: u64) {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_RBUTTON};
    use windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, GetSystemMetrics, SM_SWAPBUTTON};

    std::thread::Builder::new()
        .name("droppdf-popover-guard".to_string())
        .spawn(move || {
            let mut was_down = unsafe {
                let swapped = GetSystemMetrics(SM_SWAPBUTTON) != 0;
                let vk = if swapped { VK_RBUTTON } else { VK_LBUTTON };
                (GetAsyncKeyState(vk.0 as i32) as u16 & 0x8000) != 0
            };

            loop {
                std::thread::sleep(std::time::Duration::from_millis(40));
                let flags = app.state::<OverlayRuntimeFlags>();
                if !flags.visible.load(Ordering::SeqCst)
                    || flags.close_generation.load(Ordering::SeqCst) != expected_gen
                    || !flags.post_drop_ui_active.load(Ordering::SeqCst)
                {
                    break;
                }

                let is_minimized = app
                    .get_webview_window(OVERLAY_LABEL)
                    .and_then(|w| w.is_minimized().ok())
                    .unwrap_or(false);
                if is_minimized {
                    continue;
                }

                let now = epoch_millis();
                let is_running = flags.running.load(Ordering::SeqCst);

                let result_at = flags.result_shown_ms.load(Ordering::SeqCst);
                if result_at > 0
                    && !flags.result_hovered.load(Ordering::SeqCst)
                    && now.saturating_sub(result_at) >= RESULT_AUTO_HIDE_MS
                {
                    hide_ring(&app, RingHideReason::ResultTimeout);
                    break;
                }

                let pop_activity = flags.popover_activity_ms.load(Ordering::SeqCst);
                if pop_activity > 0
                    && !is_running
                    && now.saturating_sub(pop_activity) >= POPOVER_INACTIVITY_TIMEOUT_MS
                {
                    hide_ring(&app, RingHideReason::PopoverInactivityTimeout);
                    break;
                }

                let is_down = unsafe {
                    let swapped = GetSystemMetrics(SM_SWAPBUTTON) != 0;
                    let vk = if swapped { VK_RBUTTON } else { VK_LBUTTON };
                    (GetAsyncKeyState(vk.0 as i32) as u16 & 0x8000) != 0
                };
                if is_down && !was_down && !is_running {
                    let mut pt = POINT::default();
                    let _ = unsafe { GetCursorPos(&mut pt) };
                    if !is_cursor_inside_overlay(&app, pt.x, pt.y, 6)
                        && !is_cursor_over_windows_taskbar(pt.x, pt.y)
                    {
                        hide_ring(&app, RingHideReason::OutsideClick);
                        break;
                    }
                }
                was_down = is_down;
            }
        })
        .ok();
}

#[cfg(target_os = "windows")]
fn is_cursor_over_windows_taskbar(x: i32, y: i32) -> bool {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::WindowsAndMessaging::{GetAncestor, GetClassNameW, WindowFromPoint, GA_ROOT};

    unsafe {
        let hwnd = WindowFromPoint(POINT { x, y });
        if hwnd.0.is_null() {
            return false;
        }
        let root = GetAncestor(hwnd, GA_ROOT);
        for candidate in [hwnd, root] {
            if candidate.0.is_null() {
                continue;
            }
            let mut buf = [0u16; 64];
            let len = GetClassNameW(candidate, &mut buf);
            if len > 0 {
                let name = String::from_utf16_lossy(&buf[..len as usize]);
                if name == "Shell_TrayWnd" || name == "Shell_SecondaryTrayWnd" {
                    return true;
                }
            }
        }
        false
    }
}

#[cfg(not(target_os = "windows"))]
fn spawn_popover_guard_thread(app: AppHandle, expected_gen: u64) {
    std::thread::Builder::new()
        .name("droppdf-popover-guard".to_string())
        .spawn(move || loop {
            std::thread::sleep(std::time::Duration::from_millis(200));
            let flags = app.state::<OverlayRuntimeFlags>();
            if !flags.visible.load(Ordering::SeqCst)
                || flags.close_generation.load(Ordering::SeqCst) != expected_gen
                || !flags.post_drop_ui_active.load(Ordering::SeqCst)
            {
                break;
            }
            let is_minimized = app
                .get_webview_window(OVERLAY_LABEL)
                .and_then(|w| w.is_minimized().ok())
                .unwrap_or(false);
            if is_minimized {
                continue;
            }
            let now = epoch_millis();
            let is_running = flags.running.load(Ordering::SeqCst);

            let result_at = flags.result_shown_ms.load(Ordering::SeqCst);
            if result_at > 0
                && !flags.result_hovered.load(Ordering::SeqCst)
                && now.saturating_sub(result_at) >= RESULT_AUTO_HIDE_MS
            {
                hide_ring(&app, RingHideReason::ResultTimeout);
                break;
            }

            let pop_activity = flags.popover_activity_ms.load(Ordering::SeqCst);
            if pop_activity > 0
                && !is_running
                && now.saturating_sub(pop_activity) >= POPOVER_INACTIVITY_TIMEOUT_MS
            {
                hide_ring(&app, RingHideReason::PopoverInactivityTimeout);
                break;
            }
        })
        .ok();
}

pub fn create_overlay_window_once(app: &AppHandle) -> Result<WebviewWindow, String> {
    if let Some(existing) = app.get_webview_window(OVERLAY_LABEL) {
        return Ok(existing);
    }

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
                    flags
                        .first_native_drag_event_ms
                        .compare_exchange(0, now, Ordering::SeqCst, Ordering::SeqCst)
                        .ok();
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
                    if flags.dropping.load(Ordering::SeqCst)
                        || flags.post_drop_ui_active.load(Ordering::SeqCst)
                    {
                        return;
                    }
                    flags.native_in_overlay.store(false, Ordering::SeqCst);
                    let now = epoch_millis();
                    flags
                        .native_leave_ms
                        .compare_exchange(0, now, Ordering::SeqCst, Ordering::SeqCst)
                        .ok();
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
        SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WS_EX_APPWINDOW, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
        WS_EX_TRANSPARENT,
    };

    if let Ok(handle) = win.window_handle() {
        if let RawWindowHandle::Win32(win32_handle) = handle.as_raw() {
            let hwnd = HWND(win32_handle.hwnd.get() as *mut std::ffi::c_void);
            unsafe {
                let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
                let next_style = (ex_style | (WS_EX_NOACTIVATE.0 | WS_EX_TOOLWINDOW.0) as isize)
                    & !(WS_EX_TRANSPARENT.0 as isize)
                    & !(WS_EX_APPWINDOW.0 as isize);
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

/// Switches a frameless overlay window into a real taskbar-capable native popup window on Windows:
/// clears WS_EX_NOACTIVATE / WS_EX_TRANSPARENT / WS_EX_TOOLWINDOW and sets WS_EX_APPWINDOW + WS_MINIMIZEBOX.
#[cfg(target_os = "windows")]
fn apply_popup_window_styles(win: &WebviewWindow) {
    use raw_window_handle::{HasWindowHandle, RawWindowHandle};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, GWL_STYLE,
        SWP_FRAMECHANGED, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WS_EX_APPWINDOW, WS_EX_NOACTIVATE,
        WS_EX_TOOLWINDOW, WS_EX_TRANSPARENT, WS_MINIMIZEBOX,
    };

    if let Ok(handle) = win.window_handle() {
        if let RawWindowHandle::Win32(win32_handle) = handle.as_raw() {
            let hwnd = HWND(win32_handle.hwnd.get() as *mut std::ffi::c_void);
            unsafe {
                let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
                let next_basic = style | (WS_MINIMIZEBOX.0 as isize);
                if next_basic != style {
                    let _ = SetWindowLongPtrW(hwnd, GWL_STYLE, next_basic);
                }
                let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
                let next_ex = (ex_style | (WS_EX_APPWINDOW.0 as isize))
                    & !(WS_EX_NOACTIVATE.0 as isize)
                    & !(WS_EX_TRANSPARENT.0 as isize)
                    & !(WS_EX_TOOLWINDOW.0 as isize);
                if next_ex != ex_style {
                    let _ = SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next_ex);
                }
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
    let _ = win.set_always_on_top(true);
    let _ = win.show();
}

pub fn set_overlay_dropping(app: &AppHandle, dropping: bool) {
    let flags = app.state::<OverlayRuntimeFlags>();
    flags.dropping.store(dropping, Ordering::SeqCst);
    if dropping {
        flags.native_leave_ms.store(0, Ordering::SeqCst);
    }
}

/// Switches the overlay between non-activating drag mode and focusable popover mode.
/// On Windows, clears WS_EX_NOACTIVATE and uses SetForegroundWindow + AttachThreadInput
/// workaround so text inputs inside the popover receive keyboard typing immediately.
/// Returns `Ok(true)` if focus succeeded, or `Ok(false)` if fallback to main app is needed.
pub fn set_overlay_focusable(app: &AppHandle, focusable: bool) -> Result<bool, String> {
    let flags = app.state::<OverlayRuntimeFlags>();
    flags.post_drop_ui_active.store(focusable, Ordering::SeqCst);
    if focusable {
        flags.native_leave_ms.store(0, Ordering::SeqCst);
    }

    let Some(win) = app.get_webview_window(OVERLAY_LABEL) else {
        let msg = "Overlay window unavailable".to_string();
        if let Ok(mut g) = flags.extra_diag.lock() {
            g.focus_result = Some(format!("failed: {msg}"));
        }
        return Ok(false);
    };

    let _ = win.set_focusable(focusable);

    if focusable {
        let _ = win.set_skip_taskbar(false);
        #[cfg(target_os = "windows")]
        {
            use raw_window_handle::{HasWindowHandle, RawWindowHandle};
            use windows::Win32::Foundation::{FALSE, HWND, TRUE};
            use windows::Win32::System::Threading::{AttachThreadInput, GetCurrentThreadId};
            use windows::Win32::UI::WindowsAndMessaging::{
                BringWindowToTop, GetForegroundWindow, GetWindowThreadProcessId,
                SetForegroundWindow, SetWindowPos, ShowWindow, HWND_TOPMOST, SWP_FRAMECHANGED,
                SWP_NOMOVE, SWP_NOSIZE, SW_SHOW,
            };

            apply_popup_window_styles(&win);

            let mut focused = false;
            let mut detail = "no-win32-handle".to_string();

            if let Ok(handle) = win.window_handle() {
                if let RawWindowHandle::Win32(win32_handle) = handle.as_raw() {
                    let hwnd = HWND(win32_handle.hwnd.get() as *mut std::ffi::c_void);
                    unsafe {
                        let _ = ShowWindow(hwnd, SW_SHOW);
                        let _ = SetWindowPos(
                            hwnd,
                            HWND_TOPMOST,
                            0,
                            0,
                            0,
                            0,
                            SWP_NOMOVE | SWP_NOSIZE | SWP_FRAMECHANGED,
                        );

                        if SetForegroundWindow(hwnd).as_bool() && GetForegroundWindow() == hwnd {
                            focused = true;
                            detail = "focused".to_string();
                        } else {
                            // AttachThreadInput workaround for Windows foreground lock
                            let fg_hwnd = GetForegroundWindow();
                            let fg_thread = GetWindowThreadProcessId(fg_hwnd, None);
                            let cur_thread = GetCurrentThreadId();
                            let attached = if fg_thread != 0 && fg_thread != cur_thread {
                                AttachThreadInput(cur_thread, fg_thread, TRUE).as_bool()
                            } else {
                                false
                            };
                            let _ = BringWindowToTop(hwnd);
                            let ok_fg = SetForegroundWindow(hwnd).as_bool();
                            if attached {
                                let _ = AttachThreadInput(cur_thread, fg_thread, FALSE);
                            }
                            if ok_fg || GetForegroundWindow() == hwnd {
                                focused = true;
                                detail = "focused-via-attach".to_string();
                            } else {
                                detail = "SetForegroundWindow denied by Windows".to_string();
                            }
                        }
                    }
                }
            }

            let tauri_focus = win.set_focus().is_ok();
            if tauri_focus && !focused {
                focused = true;
                detail = "focused-via-tauri".to_string();
            }

            if let Ok(mut g) = flags.extra_diag.lock() {
                g.focus_result = Some(detail.clone());
            }
            if !focused {
                if let Some(diag) = app.try_state::<SharedDiagnostics>() {
                    diag.record_error(&format!("Overlay focus failed: {detail}"));
                }
            }
            return Ok(focused);
        }

        #[cfg(not(target_os = "windows"))]
        {
            let ok = win.set_focus().is_ok();
            if let Ok(mut g) = flags.extra_diag.lock() {
                g.focus_result = Some(if ok {
                    "focused".to_string()
                } else {
                    "failed: set_focus returned error".to_string()
                });
            }
            return Ok(ok);
        }
    } else {
        flags.popup_mode.store(false, Ordering::SeqCst);
        let _ = win.set_skip_taskbar(true);
        #[cfg(target_os = "windows")]
        apply_non_activating_styles(&win);
        if let Ok(mut g) = flags.extra_diag.lock() {
            g.focus_result = Some("restored-noactivate".to_string());
        }
        Ok(true)
    }
}

/// Resizes the ring overlay tightly around a native popup card and ensures it behaves like a
/// taskbar-visible, draggable desktop window with no surrounding gray area.
pub fn set_overlay_popup_size(
    app: &AppHandle,
    width_logical: f64,
    height_logical: f64,
    title: Option<String>,
) -> Result<(), String> {
    let Some(win) = app.get_webview_window(OVERLAY_LABEL) else {
        return Ok(());
    };
    let flags = app.state::<OverlayRuntimeFlags>();
    let entering_popup = !flags.popup_mode.swap(true, Ordering::SeqCst);
    flags.post_drop_ui_active.store(true, Ordering::SeqCst);

    if let Some(t) = title {
        let trimmed = t.trim();
        if !trimmed.is_empty() {
            let _ = win.set_title(&format!("DropPDF — {trimmed}"));
        }
    }

    let _ = win.set_skip_taskbar(false);
    #[cfg(target_os = "windows")]
    if entering_popup {
        apply_popup_window_styles(&win);
    }

    let cur_pos = win.outer_position().unwrap_or(PhysicalPosition::new(0, 0));
    let cur_size = win.outer_size().unwrap_or(PhysicalSize::new(
        OVERLAY_LOGICAL_SIZE as u32,
        OVERLAY_LOGICAL_SIZE as u32,
    ));
    let center_x = cur_pos.x + (cur_size.width as i32) / 2;
    let center_y = cur_pos.y + (cur_size.height as i32) / 2;

    let mut scale = win.scale_factor().unwrap_or(1.0);
    let mut work_bounds: Option<(i32, i32, i32, i32)> = None;
    if let Ok(monitors) = app.available_monitors() {
        let matched = monitors.iter().find(|m| {
            let p = m.position();
            let s = m.size();
            center_x >= p.x
                && center_x < p.x + s.width as i32
                && center_y >= p.y
                && center_y < p.y + s.height as i32
        });
        if let Some(m) = matched.or_else(|| monitors.first()) {
            scale = m.scale_factor();
            let wa = m.work_area();
            let full = m.size();
            let wa_w = wa.size.width as i32;
            let wa_h = wa.size.height as i32;
            let mut usable_h = wa_h;
            // Fallback taskbar safety margin if a platform reports full monitor height as work_area.
            if wa_h >= full.height as i32 {
                let margin = (48.0 * if scale.is_finite() && scale > 0.0 { scale } else { 1.0 }).round() as i32;
                usable_h = (wa_h - margin).max(240);
            }
            work_bounds = Some((wa.position.x, wa.position.y, wa_w, usable_h));
        }
    }
    let safe_scale = if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    };

    let max_logical_w = work_bounds
        .map(|(_, _, ww, _)| ((ww as f64 / safe_scale) - 16.0).max(280.0))
        .unwrap_or(520.0)
        .min(520.0);
    let logical_w = width_logical.clamp(280.0, max_logical_w);
    let max_logical_h = work_bounds
        .map(|(_, _, _, wh)| ((wh as f64 / safe_scale) - 16.0).max(220.0))
        .unwrap_or(820.0);
    let logical_h = height_logical.clamp(110.0, max_logical_h);

    // Use ceil() so fractional 125%/150% DPI scaling never loses 1px and triggers a scrollbar.
    let mut phys_w = (logical_w * safe_scale).ceil() as u32;
    let mut phys_h = (logical_h * safe_scale).ceil() as u32;
    if let Some((_, _, ww, wh)) = work_bounds {
        phys_w = phys_w.min(ww.max(280) as u32);
        phys_h = phys_h.min(wh.max(110) as u32);
    }

    if entering_popup {
        let _ = win.set_size(PhysicalSize::new(phys_w, phys_h));
        let mut next_x = center_x - (phys_w as i32) / 2;
        let mut next_y = center_y - (phys_h as i32) / 2;
        if let Some((wx, wy, ww, wh)) = work_bounds {
            let max_x = wx + ww - phys_w as i32;
            let max_y = wy + wh - phys_h as i32;
            next_x = if max_x >= wx { next_x.clamp(wx, max_x) } else { wx };
            next_y = if max_y >= wy { next_y.clamp(wy, max_y) } else { wy };
        }
        let _ = win.set_position(PhysicalPosition::new(next_x, next_y));
    } else if let Some((wx, wy, ww, wh)) = work_bounds {
        // Keep the user's dragged position anchored; move up/left if growth overflows the work area.
        let mut next_x = cur_pos.x;
        let mut next_y = cur_pos.y;
        let max_x = (wx + ww - phys_w as i32).max(wx);
        let max_y = (wy + wh - phys_h as i32).max(wy);
        next_x = next_x.clamp(wx, max_x);
        next_y = next_y.clamp(wy, max_y);
        if next_x < cur_pos.x || next_y < cur_pos.y {
            let _ = win.set_position(PhysicalPosition::new(next_x, next_y));
            let _ = win.set_size(PhysicalSize::new(phys_w, phys_h));
        } else {
            let _ = win.set_size(PhysicalSize::new(phys_w, phys_h));
            if next_x != cur_pos.x || next_y != cur_pos.y {
                let _ = win.set_position(PhysicalPosition::new(next_x, next_y));
            }
        }
    } else {
        let _ = win.set_size(PhysicalSize::new(phys_w, phys_h));
    }

    Ok(())
}

/// Starts native OS window dragging for the popup so it moves freely across all monitors.
pub fn start_overlay_drag(app: &AppHandle) -> Result<(), String> {
    let Some(win) = app.get_webview_window(OVERLAY_LABEL) else {
        return Ok(());
    };
    win.start_dragging()
        .map_err(|e| format!("Failed starting overlay window drag: {e}"))
}

/// Atomically prepares the taskbar icon and minimizes the popup in one click.
pub fn minimize_overlay(app: &AppHandle) -> Result<(), String> {
    let Some(win) = app.get_webview_window(OVERLAY_LABEL) else {
        return Ok(());
    };
    let _ = win.set_skip_taskbar(false);
    #[cfg(target_os = "windows")]
    {
        use raw_window_handle::{HasWindowHandle, RawWindowHandle};
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{ShowWindow, SW_MINIMIZE};

        apply_popup_window_styles(&win);
        if let Ok(handle) = win.window_handle() {
            if let RawWindowHandle::Win32(win32_handle) = handle.as_raw() {
                let hwnd = HWND(win32_handle.hwnd.get() as *mut std::ffi::c_void);
                unsafe {
                    let _ = ShowWindow(hwnd, SW_MINIMIZE);
                }
                return Ok(());
            }
        }
    }
    win.minimize()
        .map_err(|e| format!("Failed minimizing overlay window: {e}"))
}

/// Restores a minimized popup window and keeps its taskbar entry intact.
pub fn restore_overlay(app: &AppHandle) -> Result<(), String> {
    let Some(win) = app.get_webview_window(OVERLAY_LABEL) else {
        return Ok(());
    };
    let _ = win.set_skip_taskbar(false);
    #[cfg(target_os = "windows")]
    {
        use raw_window_handle::{HasWindowHandle, RawWindowHandle};
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{ShowWindow, SW_RESTORE};

        apply_popup_window_styles(&win);
        if let Ok(handle) = win.window_handle() {
            if let RawWindowHandle::Win32(win32_handle) = handle.as_raw() {
                let hwnd = HWND(win32_handle.hwnd.get() as *mut std::ffi::c_void);
                unsafe {
                    let _ = ShowWindow(hwnd, SW_RESTORE);
                }
            }
        }
    }
    let _ = win.unminimize();
    let _ = win.show();
    let _ = win.set_focus();
    Ok(())
}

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
    flags.running.store(false, Ordering::SeqCst);
    flags.popup_mode.store(false, Ordering::SeqCst);
    flags.post_drop_ui_active.store(false, Ordering::SeqCst);
    flags.popover_activity_ms.store(0, Ordering::SeqCst);
    flags.result_shown_ms.store(0, Ordering::SeqCst);
    flags.result_hovered.store(false, Ordering::SeqCst);
    flags.native_in_overlay.store(false, Ordering::SeqCst);
    flags.native_leave_ms.store(0, Ordering::SeqCst);
    flags.first_native_drag_event_ms.store(0, Ordering::SeqCst);
    flags.last_native_over_ms.store(0, Ordering::SeqCst);
    flags.visible.store(true, Ordering::SeqCst);
    if let Ok(mut g) = flags.extra_diag.lock() {
        g.popover_state = Some("ring-visible".to_string());
    }

    let _ = win.set_title("DropPDF Ring Overlay");
    let _ = win.set_skip_taskbar(true);
    let _ = win.set_focusable(false);
    let _ = win.set_always_on_top(true);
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
    flags.running.store(false, Ordering::SeqCst);
    flags.popup_mode.store(false, Ordering::SeqCst);
    flags.post_drop_ui_active.store(false, Ordering::SeqCst);
    flags.popover_activity_ms.store(0, Ordering::SeqCst);
    flags.result_shown_ms.store(0, Ordering::SeqCst);
    flags.result_hovered.store(false, Ordering::SeqCst);
    flags.native_in_overlay.store(false, Ordering::SeqCst);
    flags.native_leave_ms.store(0, Ordering::SeqCst);
    flags.first_native_drag_event_ms.store(0, Ordering::SeqCst);
    flags.last_native_over_ms.store(0, Ordering::SeqCst);
    flags.close_generation.fetch_add(1, Ordering::SeqCst);
    if let Ok(mut g) = flags.extra_diag.lock() {
        g.popover_state = Some("hidden".to_string());
    }
    if let Some(diagnostics) = app.try_state::<SharedDiagnostics>() {
        diagnostics.record_hide(reason.as_str());
    }
    if let Some(win) = app.get_webview_window(OVERLAY_LABEL) {
        let _ = win.set_skip_taskbar(true);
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
                SetWindowPos, ShowWindow, HWND_NOTOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
                SW_HIDE,
            };
            apply_non_activating_styles(&win);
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
