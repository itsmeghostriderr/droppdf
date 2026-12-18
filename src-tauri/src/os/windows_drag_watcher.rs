//! Isolated Windows global drag watcher using WH_MOUSE_LL + Shell COM selection.
//! Hook callback only forwards minimal mouse coordinates across a channel and returns immediately.

#[cfg(target_os = "windows")]
mod imp {
    use crate::os::diagnostics::SharedDiagnostics;
    use crate::os::overlay_window::{
        hide_ring_overlay, is_cursor_inside_overlay, show_ring_at, OverlayRuntimeFlags,
    };
    use crate::os::ring_state::{classify_selection, DragRingMachine, DragRingPhase};
    use crate::os::settings_store::DesktopRingSettings;
    use std::mem::ManuallyDrop;
    use std::path::Path;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::mpsc::{self, Receiver, Sender};
    use std::sync::{Arc, Mutex, OnceLock};
    use std::time::{Duration, Instant};
    use tauri::{AppHandle, Manager};
    use windows::core::Interface;
    use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, POINT, WPARAM};
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_APARTMENTTHREADED,
        COINIT_DISABLE_OLE1DDE, VARIANT, VARIANT_0, VARIANT_0_0, VARIANT_0_0_0, VT_EMPTY, VT_I4,
    };
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_ESCAPE, VK_MENU, VK_SHIFT,
    };
    use windows::Win32::UI::Shell::{
        FolderItems, IShellFolderViewDual, IShellWindows, ShellWindows, CSIDL_DESKTOP,
        SWC_DESKTOP, SWFO_NEEDDISPATCH,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, DispatchMessageW, GetAncestor, GetClassNameW, GetCursorPos,
        GetForegroundWindow, GetMessageW, SetWindowsHookExW, TranslateMessage,
        UnhookWindowsHookEx, GA_ROOT, HHOOK, MSLLHOOKSTRUCT, MSG, WH_MOUSE_LL, WM_LBUTTONDOWN,
        WM_LBUTTONUP, WM_MOUSEMOVE,
    };
    use windows::Win32::Web::InternetExplorer::IWebBrowser2;

    #[derive(Debug, Clone, Copy)]
    enum RawMouseEvent {
        LButtonDown { x: i32, y: i32 },
        MouseMove { x: i32, y: i32 },
        LButtonUp { x: i32, y: i32 },
    }

    static HOOK_SENDER: OnceLock<Mutex<Option<Sender<RawMouseEvent>>>> = OnceLock::new();

    unsafe extern "system" fn low_level_mouse_proc(
        n_code: i32,
        w_param: WPARAM,
        l_param: LPARAM,
    ) -> LRESULT {
        if n_code >= 0 {
            let info = *(l_param.0 as *const MSLLHOOKSTRUCT);
            let ev = match w_param.0 as u32 {
                WM_LBUTTONDOWN => Some(RawMouseEvent::LButtonDown {
                    x: info.pt.x,
                    y: info.pt.y,
                }),
                WM_MOUSEMOVE => Some(RawMouseEvent::MouseMove {
                    x: info.pt.x,
                    y: info.pt.y,
                }),
                WM_LBUTTONUP => Some(RawMouseEvent::LButtonUp {
                    x: info.pt.x,
                    y: info.pt.y,
                }),
                _ => None,
            };

            if let Some(event) = ev {
                if let Some(lock) = HOOK_SENDER.get() {
                    if let Ok(guard) = lock.try_lock() {
                        if let Some(tx) = guard.as_ref() {
                            let _ = tx.send(event);
                        }
                    }
                }
            }
        }
        CallNextHookEx(HHOOK(std::ptr::null_mut()), n_code, w_param, l_param)
    }

    fn window_class_name(hwnd: HWND) -> String {
        if hwnd.0.is_null() {
            return String::new();
        }
        let mut buf = [0u16; 256];
        let len = unsafe { GetClassNameW(hwnd, &mut buf) };
        if len > 0 {
            String::from_utf16_lossy(&buf[..len as usize])
        } else {
            String::new()
        }
    }

    #[derive(Debug, Clone)]
    enum ShellTarget {
        Desktop,
        Explorer(isize),
    }

    fn detect_explorer_or_desktop_at(x: i32, y: i32) -> Option<(ShellTarget, String)> {
        unsafe {
            let hwnd = windows::Win32::UI::WindowsAndMessaging::WindowFromPoint(POINT { x, y });
            if hwnd.0.is_null() {
                return None;
            }
            let cls = window_class_name(hwnd);
            let root = GetAncestor(hwnd, GA_ROOT);
            let root_cls = window_class_name(root);

            let is_desktop_class = matches!(
                root_cls.as_str(),
                "Progman" | "WorkerW"
            ) || matches!(cls.as_str(), "Progman" | "WorkerW");

            if is_desktop_class {
                let effective = if cls.is_empty() { root_cls } else { cls };
                return Some((ShellTarget::Desktop, effective));
            }

            let is_explorer_window = matches!(
                root_cls.as_str(),
                "CabinetWClass" | "ExploreWClass"
            ) || matches!(
                cls.as_str(),
                "CabinetWClass" | "ExploreWClass" | "DirectUIHWND" | "SysListView32"
            );

            if is_explorer_window {
                let target_hwnd = if !root.0.is_null() { root.0 } else { hwnd.0 } as isize;
                let effective = if cls.is_empty() { root_cls } else { cls };
                return Some((ShellTarget::Explorer(target_hwnd), effective));
            }

            None
        }
    }

    fn make_i4_variant(val: i32) -> VARIANT {
        let vt = ManuallyDrop::new(VARIANT_0_0 {
            vt: VT_I4,
            wReserved1: 0,
            wReserved2: 0,
            wReserved3: 0,
            Anonymous: VARIANT_0_0_0 { lVal: val },
        });
        VARIANT {
            Anonymous: VARIANT_0 { Anonymous: vt },
        }
    }

    fn make_empty_variant() -> VARIANT {
        let vt = ManuallyDrop::new(VARIANT_0_0 {
            vt: VT_EMPTY,
            wReserved1: 0,
            wReserved2: 0,
            wReserved3: 0,
            Anonymous: VARIANT_0_0_0 { llVal: 0 },
        });
        VARIANT {
            Anonymous: VARIANT_0 { Anonymous: vt },
        }
    }

    unsafe fn extract_paths_from_browser(browser: &IWebBrowser2) -> Vec<String> {
        let mut out = Vec::new();
        let Ok(doc) = browser.Document() else {
            return out;
        };
        let Ok(view) = doc.cast::<IShellFolderViewDual>() else {
            return out;
        };
        let Ok(items): Result<FolderItems, _> = view.SelectedItems() else {
            return out;
        };
        let count = items.Count().unwrap_or(0);
        for idx in 0..count {
            let mut vt_idx = make_i4_variant(idx);
            let item_res = items.Item(&vt_idx);
            ManuallyDrop::drop(&mut vt_idx.Anonymous.Anonymous);
            if let Ok(item) = item_res {
                if let Ok(is_folder) = item.IsFolder() {
                    if is_folder.as_bool() {
                        continue;
                    }
                }
                if let Ok(bstr_path) = item.Path() {
                    let s = bstr_path.to_string();
                    if !s.is_empty() && !Path::new(&s).is_dir() {
                        out.push(s);
                    }
                }
            }
        }
        out
    }

    fn read_shell_selection_for_target(target: &ShellTarget) -> Result<Vec<String>, String> {
        unsafe {
            let shell_windows: IShellWindows =
                CoCreateInstance(&ShellWindows, None, CLSCTX_ALL)
                    .map_err(|e| format!("IShellWindows CoCreateInstance failed: {e}"))?;

            match target {
                ShellTarget::Desktop => {
                    let mut vt_loc = make_i4_variant(CSIDL_DESKTOP as i32);
                    let mut vt_empty = make_empty_variant();
                    let mut hwnd_out: i32 = 0;
                    let mut disp_out = None;
                    let res = shell_windows.FindWindowSW(
                        &vt_loc,
                        &vt_empty,
                        SWC_DESKTOP,
                        &mut hwnd_out,
                        SWFO_NEEDDISPATCH,
                        &mut disp_out,
                    );
                    ManuallyDrop::drop(&mut vt_loc.Anonymous.Anonymous);
                    ManuallyDrop::drop(&mut vt_empty.Anonymous.Anonymous);
                    res.map_err(|e| format!("FindWindowSW desktop failed: {e}"))?;

                    if let Some(disp) = disp_out {
                        if let Ok(browser) = disp.cast::<IWebBrowser2>() {
                            return Ok(extract_paths_from_browser(&browser));
                        }
                    }
                    Ok(Vec::new())
                }
                ShellTarget::Explorer(target_hwnd) => {
                    let count = shell_windows.Count().unwrap_or(0);
                    let mut fallback_paths: Option<Vec<String>> = None;

                    for i in 0..count {
                        let mut vt_idx = make_i4_variant(i);
                        let item_res = shell_windows.Item(&vt_idx);
                        ManuallyDrop::drop(&mut vt_idx.Anonymous.Anonymous);
                        let Ok(disp) = item_res else { continue };
                        let Ok(browser) = disp.cast::<IWebBrowser2>() else {
                            continue;
                        };
                        let paths = extract_paths_from_browser(&browser);
                        if paths.is_empty() {
                            continue;
                        }
                        if let Ok(h) = browser.HWND() {
                            if h.0 == *target_hwnd {
                                return Ok(paths);
                            }
                        }
                        if fallback_paths.is_none() {
                            fallback_paths = Some(paths);
                        }
                    }
                    Ok(fallback_paths.unwrap_or_default())
                }
            }
        }
    }

    pub fn get_foreground_explorer_selection() -> Vec<String> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
            let fg = GetForegroundWindow();
            let fg_cls = window_class_name(fg);
            let target = if matches!(fg_cls.as_str(), "Progman" | "WorkerW") {
                ShellTarget::Desktop
            } else {
                ShellTarget::Explorer(fg.0 as isize)
            };
            let res = read_shell_selection_for_target(&target).unwrap_or_default();
            CoUninitialize();
            res
        }
    }

    pub fn get_cursor_position() -> (i32, i32) {
        unsafe {
            let mut pt = POINT::default();
            let _ = GetCursorPos(&mut pt);
            (pt.x, pt.y)
        }
    }

    fn is_trigger_key_satisfied(mode: &str) -> bool {
        unsafe {
            match mode {
                "alt" => (GetAsyncKeyState(VK_MENU.0 as i32) as u16 & 0x8000) != 0,
                "ctrl" => (GetAsyncKeyState(VK_CONTROL.0 as i32) as u16 & 0x8000) != 0,
                "shift" => (GetAsyncKeyState(VK_SHIFT.0 as i32) as u16 & 0x8000) != 0,
                _ => true,
            }
        }
    }

    fn is_escape_pressed() -> bool {
        unsafe { (GetAsyncKeyState(VK_ESCAPE.0 as i32) as u16 & 0x8000) != 0 }
    }

    pub fn start_watcher(
        app: AppHandle,
        settings_state: Arc<Mutex<DesktopRingSettings>>,
        diagnostics: SharedDiagnostics,
    ) {
        let (tx, rx): (Sender<RawMouseEvent>, Receiver<RawMouseEvent>) = mpsc::channel();
        let lock = HOOK_SENDER.get_or_init(|| Mutex::new(None));
        if let Ok(mut guard) = lock.lock() {
            *guard = Some(tx);
        }

        let hook_installed_flag = Arc::new(AtomicBool::new(false));

        // Thread 1: Dedicated WH_MOUSE_LL hook + message loop
        let diag_hook = diagnostics.clone();
        let hook_flag_clone = hook_installed_flag.clone();
        std::thread::Builder::new()
            .name("droppdf-mouse-hook".to_string())
            .spawn(move || unsafe {
                let hook = SetWindowsHookExW(
                    WH_MOUSE_LL,
                    Some(low_level_mouse_proc),
                    HINSTANCE(std::ptr::null_mut()),
                    0,
                );
                match hook {
                    Ok(h_hook) if !h_hook.is_invalid() => {
                        hook_flag_clone.store(true, Ordering::SeqCst);
                        diag_hook.set_watcher_status(true, true, "windows", None, None);
                        let mut msg = MSG::default();
                        while GetMessageW(&mut msg, HWND(std::ptr::null_mut()), 0, 0).as_bool() {
                            let _ = TranslateMessage(&msg);
                            DispatchMessageW(&msg);
                        }
                        let _ = UnhookWindowsHookEx(h_hook);
                    }
                    Ok(_) => {
                        diag_hook.set_watcher_status(
                            false,
                            false,
                            "windows",
                            None,
                            Some("SetWindowsHookExW returned an invalid hook handle.".to_string()),
                        );
                    }
                    Err(err) => {
                        diag_hook.set_watcher_status(
                            false,
                            false,
                            "windows",
                            None,
                            Some(format!("Failed installing Windows mouse hook: {err}")),
                        );
                    }
                }
            })
            .ok();

        // Thread 2: Dedicated Shell COM + Drag State Worker
        std::thread::Builder::new()
            .name("droppdf-drag-worker".to_string())
            .spawn(move || {
                unsafe {
                    let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
                }

                let mut machine = DragRingMachine::default();
                let mut active_target: Option<(ShellTarget, String)> = None;
                let mut scheduled_hide_at: Option<Instant> = None;
                let mut cursor_away_since: Option<Instant> = None;
                let mut last_cursor = (0i32, 0i32);

                loop {
                    // Poll every 35ms so Escape, 250ms LButtonUp grace, and 1.5s away timeout stay crisp
                    match rx.recv_timeout(Duration::from_millis(35)) {
                        Ok(ev) => match ev {
                            RawMouseEvent::LButtonDown { x, y } => {
                                scheduled_hide_at = None;
                                cursor_away_since = None;
                                last_cursor = (x, y);
                                active_target = detect_explorer_or_desktop_at(x, y);
                                if active_target.is_some() {
                                    machine.on_mouse_down(x, y);
                                } else {
                                    machine.reset();
                                }
                            }
                            RawMouseEvent::MouseMove { x, y } => {
                                last_cursor = (x, y);
                                if machine.phase == DragRingPhase::Dragging
                                    && machine.should_trigger_drag(x, y)
                                {
                                    let current_settings = settings_state
                                        .lock()
                                        .map(|s| s.clone())
                                        .unwrap_or_default();

                                    if current_settings.is_ring_active_now()
                                        && is_trigger_key_satisfied(&current_settings.trigger_mode)
                                    {
                                        if let Some((ref target, ref win_cls)) = active_target {
                                            match read_shell_selection_for_target(target) {
                                                Ok(paths) => {
                                                    if let Some((group, valid_paths)) =
                                                        classify_selection(&paths)
                                                    {
                                                        diagnostics.record_drag(
                                                            win_cls,
                                                            valid_paths.len(),
                                                            group.as_str(),
                                                        );
                                                        if let Some(confirmed_group) =
                                                            machine.on_drag_confirmed(
                                                                x,
                                                                y,
                                                                valid_paths.clone(),
                                                            )
                                                        {
                                                            let _ = show_ring_at(
                                                                &app,
                                                                x,
                                                                y,
                                                                valid_paths,
                                                                confirmed_group,
                                                                current_settings,
                                                                None,
                                                            );
                                                        }
                                                    } else {
                                                        // Folders-only, empty, or Other extension -> no ring
                                                        machine.reset();
                                                    }
                                                }
                                                Err(e) => {
                                                    diagnostics.record_error(&e);
                                                    machine.reset();
                                                }
                                            }
                                        }
                                    } else {
                                        machine.reset();
                                    }
                                }
                            }
                            RawMouseEvent::LButtonUp { x, y } => {
                                last_cursor = (x, y);
                                active_target = None;
                                if machine.phase == DragRingPhase::RingVisible {
                                    // Give native Tauri drop ~250 ms to land before hiding
                                    scheduled_hide_at =
                                        Some(Instant::now() + Duration::from_millis(250));
                                } else {
                                    machine.reset();
                                }
                            }
                        },
                        Err(mpsc::RecvTimeoutError::Timeout) => {}
                        Err(mpsc::RecvTimeoutError::Disconnected) => break,
                    }

                    // Check Escape cancel while ring is visible
                    if machine.phase == DragRingPhase::RingVisible && is_escape_pressed() {
                        machine.on_drop_or_cancel();
                        scheduled_hide_at = None;
                        cursor_away_since = None;
                        hide_ring_overlay(&app);
                        continue;
                    }

                    // Check scheduled 250ms mouse-up hide
                    if let Some(deadline) = scheduled_hide_at {
                        if Instant::now() >= deadline {
                            scheduled_hide_at = None;
                            let flags = app.state::<OverlayRuntimeFlags>();
                            if !flags.drop_in_progress_or_popover.load(Ordering::SeqCst) {
                                machine.on_drop_or_cancel();
                                cursor_away_since = None;
                                hide_ring_overlay(&app);
                            } else {
                                // Drop landed on overlay; reset state machine cleanly
                                machine.on_drop_or_cancel();
                            }
                        }
                    }

                    // Check 1.5s cursor-away hide while ring is visible (unless popover active)
                    if machine.phase == DragRingPhase::RingVisible && scheduled_hide_at.is_none() {
                        let flags = app.state::<OverlayRuntimeFlags>();
                        if flags.visible.load(Ordering::SeqCst)
                            && !flags.drop_in_progress_or_popover.load(Ordering::SeqCst)
                        {
                            let inside = is_cursor_inside_overlay(
                                &app,
                                last_cursor.0,
                                last_cursor.1,
                                40,
                            );
                            if inside {
                                cursor_away_since = None;
                            } else {
                                let since = cursor_away_since.get_or_insert_with(Instant::now);
                                if since.elapsed() >= Duration::from_millis(1500) {
                                    machine.on_drop_or_cancel();
                                    cursor_away_since = None;
                                    hide_ring_overlay(&app);
                                }
                            }
                        }
                    }
                }

                unsafe {
                    CoUninitialize();
                }
            })
            .ok();
    }
}

#[cfg(target_os = "windows")]
pub use imp::{get_cursor_position, get_foreground_explorer_selection, start_watcher};

#[cfg(not(target_os = "windows"))]
pub fn start_watcher(
    _app: tauri::AppHandle,
    _settings_state: std::sync::Arc<std::sync::Mutex<crate::os::settings_store::DesktopRingSettings>>,
    _diagnostics: crate::os::diagnostics::SharedDiagnostics,
) {
}

#[cfg(not(target_os = "windows"))]
pub fn get_foreground_explorer_selection() -> Vec<String> {
    Vec::new()
}

#[cfg(not(target_os = "windows"))]
pub fn get_cursor_position() -> (i32, i32) {
    (400, 400)
}
