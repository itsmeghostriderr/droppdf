//! Isolated Windows global drag watcher using WH_MOUSE_LL + Shell COM selection.
//! Hook callback only forwards minimal mouse coordinates across a channel and returns immediately.

#[cfg(windows)]
mod imp {
    use crate::os::diagnostics::SharedDiagnostics;
    use crate::os::overlay_window::{
        hide_ring, is_cursor_inside_overlay, show_ring_at, OverlayRuntimeFlags,
    };
    use crate::os::ring_state::{
        classify_selection, logical_primary_button_down, DragRingMachine, DragRingPhase,
        RingCloseInput, RingCloseMonitor, RingHideReason,
    };
    use crate::os::settings_store::DesktopRingSettings;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::mpsc::{self, Receiver, SyncSender};
    use std::sync::{Arc, Mutex, OnceLock};
    use std::time::Duration;
    use tauri::{AppHandle, Manager};
    use windows::core::{Interface, VARIANT};
    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM};
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, IDispatch, CLSCTX_ALL,
        COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE,
    };
    use windows::Win32::System::Threading::{
        GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_BELOW_NORMAL,
    };
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_ESCAPE, VK_LBUTTON, VK_MENU, VK_RBUTTON, VK_SHIFT,
    };
    use windows::Win32::UI::Shell::{
        FolderItems, IShellFolderViewDual, IShellWindows, IWebBrowser2, IsUserAnAdmin,
        ShellWindows, CSIDL_DESKTOP, SWC_DESKTOP, SWFO_NEEDDISPATCH,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, DispatchMessageW, GetAncestor, GetClassNameW, GetCursorPos,
        GetForegroundWindow, GetMessageW, GetSystemMetrics, SetWindowsHookExW, TranslateMessage,
        UnhookWindowsHookEx, WindowFromPoint, GA_ROOT, MSLLHOOKSTRUCT, MSG, WH_MOUSE_LL,
        SM_SWAPBUTTON, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MOUSEMOVE, WM_RBUTTONDOWN, WM_RBUTTONUP,
    };

    #[derive(Debug, Clone, Copy)]
    enum RawMouseEvent {
        PrimaryButtonDown { x: i32, y: i32 },
        MouseMove { x: i32, y: i32 },
        PrimaryButtonUp { x: i32, y: i32 },
    }

    static HOOK_SENDER: OnceLock<Mutex<Option<SyncSender<RawMouseEvent>>>> = OnceLock::new();
    static BUTTONS_SWAPPED: AtomicBool = AtomicBool::new(false);
    static DRAG_BUTTON_DOWN: AtomicBool = AtomicBool::new(false);

    unsafe extern "system" fn low_level_mouse_proc(
        n_code: i32,
        w_param: WPARAM,
        l_param: LPARAM,
    ) -> LRESULT {
        if n_code >= 0 && l_param.0 != 0 {
            let msg = w_param.0 as u32;
            let swapped = BUTTONS_SWAPPED.load(Ordering::Relaxed);
            let ev = match msg {
                WM_LBUTTONDOWN if !swapped => {
                    DRAG_BUTTON_DOWN.store(true, Ordering::Relaxed);
                    let info = *(l_param.0 as *const MSLLHOOKSTRUCT);
                    Some(RawMouseEvent::PrimaryButtonDown {
                        x: info.pt.x,
                        y: info.pt.y,
                    })
                }
                WM_RBUTTONDOWN if swapped => {
                    DRAG_BUTTON_DOWN.store(true, Ordering::Relaxed);
                    let info = *(l_param.0 as *const MSLLHOOKSTRUCT);
                    Some(RawMouseEvent::PrimaryButtonDown {
                        x: info.pt.x,
                        y: info.pt.y,
                    })
                }
                WM_MOUSEMOVE if DRAG_BUTTON_DOWN.load(Ordering::Relaxed) => {
                    let info = *(l_param.0 as *const MSLLHOOKSTRUCT);
                    Some(RawMouseEvent::MouseMove {
                        x: info.pt.x,
                        y: info.pt.y,
                    })
                }
                WM_LBUTTONUP if !swapped => {
                    DRAG_BUTTON_DOWN.store(false, Ordering::Relaxed);
                    let info = *(l_param.0 as *const MSLLHOOKSTRUCT);
                    Some(RawMouseEvent::PrimaryButtonUp {
                        x: info.pt.x,
                        y: info.pt.y,
                    })
                }
                WM_RBUTTONUP if swapped => {
                    DRAG_BUTTON_DOWN.store(false, Ordering::Relaxed);
                    let info = *(l_param.0 as *const MSLLHOOKSTRUCT);
                    Some(RawMouseEvent::PrimaryButtonUp {
                        x: info.pt.x,
                        y: info.pt.y,
                    })
                }
                _ => None,
            };

            if let Some(event) = ev {
                if let Some(lock) = HOOK_SENDER.get() {
                    if let Ok(guard) = lock.try_lock() {
                        if let Some(tx) = guard.as_ref() {
                            let _ = tx.try_send(event);
                        }
                    }
                }
            }
        }
        CallNextHookEx(None, n_code, w_param, l_param)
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
            let hwnd = WindowFromPoint(POINT { x, y });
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

    unsafe fn extract_paths_from_browser(browser: &IWebBrowser2) -> Result<Vec<PathBuf>, String> {
        let doc = browser
            .Document()
            .map_err(|e| format!("IWebBrowser2::Document failed: {e}"))?;
        let view = doc
            .cast::<IShellFolderViewDual>()
            .map_err(|e| format!("Cast to IShellFolderViewDual failed: {e}"))?;
        let items: FolderItems = view
            .SelectedItems()
            .map_err(|e| format!("IShellFolderViewDual::SelectedItems failed: {e}"))?;
        let count = items.Count().unwrap_or(0);
        let mut out = Vec::new();
        for idx in 0..count {
            let vt_idx = VARIANT::from(idx);
            if let Ok(item) = items.Item(&vt_idx) {
                if let Ok(is_folder) = item.IsFolder() {
                    if is_folder.as_bool() {
                        continue;
                    }
                }
                if let Ok(bstr_path) = item.Path() {
                    let s = bstr_path.to_string();
                    if !s.is_empty() {
                        let pb = PathBuf::from(&s);
                        if !pb.is_dir() {
                            out.push(pb);
                        }
                    }
                }
            }
        }
        Ok(out)
    }

    fn read_shell_selection_for_target(target: &ShellTarget) -> Result<Vec<PathBuf>, String> {
        unsafe {
            let shell_windows: IShellWindows =
                CoCreateInstance(&ShellWindows, None, CLSCTX_ALL)
                    .map_err(|e| format!("IShellWindows CoCreateInstance failed: {e}"))?;

            match target {
                ShellTarget::Desktop => {
                    let vt_loc = VARIANT::from(CSIDL_DESKTOP as i32);
                    let vt_empty = VARIANT::default();
                    let mut hwnd_out: i32 = 0;
                    let disp: IDispatch = shell_windows
                        .FindWindowSW(
                            &vt_loc,
                            &vt_empty,
                            SWC_DESKTOP,
                            &mut hwnd_out,
                            SWFO_NEEDDISPATCH,
                        )
                        .map_err(|e| format!("FindWindowSW desktop failed: {e}"))?;

                    let browser: IWebBrowser2 = disp
                        .cast()
                        .map_err(|e| format!("Desktop dispatch cast to IWebBrowser2 failed: {e}"))?;
                    extract_paths_from_browser(&browser)
                }
                ShellTarget::Explorer(target_hwnd) => {
                    let count = shell_windows
                        .Count()
                        .map_err(|e| format!("IShellWindows::Count failed: {e}"))?;
                    let mut fallback_paths: Option<Vec<PathBuf>> = None;

                    for i in 0..count {
                        let vt_idx = VARIANT::from(i);
                        let Ok(disp) = shell_windows.Item(&vt_idx) else {
                            continue;
                        };
                        let Ok(browser) = disp.cast::<IWebBrowser2>() else {
                            continue;
                        };
                        let Ok(paths) = extract_paths_from_browser(&browser) else {
                            continue;
                        };
                        if paths.is_empty() {
                            continue;
                        }
                        if let Ok(h) = browser.HWND() {
                            if (h.0 as isize) == *target_hwnd {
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
            let res = read_shell_selection_for_target(&target)
                .unwrap_or_default()
                .into_iter()
                .map(|p| p.to_string_lossy().to_string())
                .collect();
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

    fn is_logical_primary_down() -> bool {
        unsafe {
            let swapped = GetSystemMetrics(SM_SWAPBUTTON) != 0;
            let left_down =
                (GetAsyncKeyState(VK_LBUTTON.0 as i32) as u16 & 0x8000) != 0;
            let right_down =
                (GetAsyncKeyState(VK_RBUTTON.0 as i32) as u16 & 0x8000) != 0;
            logical_primary_button_down(left_down, right_down, swapped)
        }
    }

    fn is_escape_pressed() -> bool {
        unsafe { (GetAsyncKeyState(VK_ESCAPE.0 as i32) as u16 & 0x8000) != 0 }
    }

    fn current_epoch_millis() -> u64 {
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|duration| duration.as_millis() as u64)
            .unwrap_or(0)
    }

    pub fn start_watcher(
        app: AppHandle,
        settings_state: Arc<Mutex<DesktopRingSettings>>,
        diagnostics: SharedDiagnostics,
    ) {
        let (tx, rx): (SyncSender<RawMouseEvent>, Receiver<RawMouseEvent>) =
            mpsc::sync_channel(32);
        unsafe {
            BUTTONS_SWAPPED.store(GetSystemMetrics(SM_SWAPBUTTON) != 0, Ordering::Relaxed);
        }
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
                    None,
                    0,
                );
                match hook {
                    Ok(h_hook) if !h_hook.is_invalid() => {
                        hook_flag_clone.store(true, Ordering::SeqCst);
                        let is_admin = IsUserAnAdmin().as_bool();
                        let admin_note = if is_admin {
                            Some("DropPDF is running as administrator. Windows UIPI blocks drag-and-drop from standard (non-admin) File Explorer windows into elevated apps. Run DropPDF normally without administrator privileges.".to_string())
                        } else {
                            None
                        };
                        diag_hook.set_watcher_status(true, true, "windows", admin_note, None);
                        let mut msg = MSG::default();
                        while GetMessageW(&mut msg, None, 0, 0).as_bool() {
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
                    let _ = SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_BELOW_NORMAL);
                    let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
                }

                let mut machine = DragRingMachine::default();
                let mut active_target: Option<(ShellTarget, String)> = None;
                let mut last_cursor = (0i32, 0i32);
                let mut close_monitor: Option<RingCloseMonitor> = None;
                let mut observed_close_generation = app
                    .state::<OverlayRuntimeFlags>()
                    .close_generation
                    .load(Ordering::SeqCst);
                let mut observed_native_over_ms = 0u64;
                let mut observed_native_leave_ms = 0u64;

                loop {
                    let visible = app
                        .state::<OverlayRuntimeFlags>()
                        .visible
                        .load(Ordering::SeqCst);
                    match rx.recv_timeout(Duration::from_millis(if visible { 25 } else { 200 })) {
                        Ok(ev) => match ev {
                            RawMouseEvent::PrimaryButtonDown { x, y } => {
                                unsafe {
                                    BUTTONS_SWAPPED.store(
                                        GetSystemMetrics(SM_SWAPBUTTON) != 0,
                                        Ordering::Relaxed,
                                    );
                                }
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
                                                Ok(path_bufs) => {
                                                    let paths: Vec<String> = path_bufs
                                                        .into_iter()
                                                        .map(|p| p.to_string_lossy().to_string())
                                                        .collect();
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
                                                                true,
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
                            RawMouseEvent::PrimaryButtonUp { x, y } => {
                                last_cursor = (x, y);
                                active_target = None;
                                if machine.phase != DragRingPhase::RingVisible
                                    && machine.phase != DragRingPhase::Dropping
                                {
                                    machine.reset();
                                }
                            }
                        },
                        Err(mpsc::RecvTimeoutError::Timeout) => {}
                        Err(mpsc::RecvTimeoutError::Disconnected) => break,
                    }

                    let flags = app.state::<OverlayRuntimeFlags>();
                    let generation = flags.close_generation.load(Ordering::SeqCst);
                    if generation != observed_close_generation {
                        observed_close_generation = generation;
                        close_monitor = None;
                        observed_native_over_ms = 0;
                        observed_native_leave_ms = 0;
                        machine.reset();
                        active_target = None;
                    }

                    if flags.visible.load(Ordering::SeqCst) {
                        let now_ms = current_epoch_millis();
                        let (cursor_x, cursor_y) = get_cursor_position();
                        last_cursor = (cursor_x, cursor_y);
                        if close_monitor.is_none() {
                            close_monitor = Some(RingCloseMonitor::new(
                                now_ms,
                                last_cursor,
                                flags.automatic_drag.load(Ordering::SeqCst),
                            ));
                        }
                        let is_dropping = flags.dropping.load(Ordering::SeqCst);
                        let post_drop_ui = flags.post_drop_ui_active.load(Ordering::SeqCst);
                        if let Some(monitor) = close_monitor.as_mut() {
                            if is_dropping {
                                monitor.begin_drop();
                                machine.on_begin_drop();
                            }
                            monitor.set_post_drop_ui_active(post_drop_ui);
                        }

                        let native_over = flags.last_native_over_ms.load(Ordering::SeqCst);
                        if native_over > observed_native_over_ms {
                            observed_native_over_ms = native_over;
                            observed_native_leave_ms = 0;
                            if let Some(monitor) = close_monitor.as_mut() {
                                monitor.record_native_over(native_over);
                            }
                        }

                        let native_leave = flags.native_leave_ms.load(Ordering::SeqCst);
                        if native_leave > observed_native_leave_ms
                            && native_leave >= native_over
                            && !flags.native_in_overlay.load(Ordering::SeqCst)
                        {
                            observed_native_leave_ms = native_leave;
                            if let Some(monitor) = close_monitor.as_mut() {
                                monitor.native_leave(native_leave);
                            }
                        }

                        let monitor_reason = close_monitor.as_mut().and_then(|monitor| {
                            monitor.poll(RingCloseInput {
                                now_ms,
                                cursor: last_cursor,
                                cursor_inside: is_cursor_inside_overlay(
                                    &app,
                                    last_cursor.0,
                                    last_cursor.1,
                                    40,
                                ),
                                primary_button_down: is_logical_primary_down(),
                                escape_pressed: is_escape_pressed(),
                            })
                        });
                        if let Some(reason) = monitor_reason {
                            hide_ring(&app, reason);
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

#[cfg(windows)]
pub use imp::{get_cursor_position, get_foreground_explorer_selection, start_watcher};

#[cfg(not(windows))]
pub fn start_watcher(
    _app: tauri::AppHandle,
    _settings_state: std::sync::Arc<std::sync::Mutex<crate::os::settings_store::DesktopRingSettings>>,
    _diagnostics: crate::os::diagnostics::SharedDiagnostics,
) {
}

#[cfg(not(windows))]
pub fn get_foreground_explorer_selection() -> Vec<String> {
    Vec::new()
}

#[cfg(not(windows))]
pub fn get_cursor_position() -> (i32, i32) {
    (400, 400)
}
