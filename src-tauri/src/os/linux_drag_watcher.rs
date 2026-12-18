//! Linux session detection & honest Wayland/X11 watcher diagnostics.
//! Requirement 7: on Wayland show a clear note ("System-wide drag ring is not supported on Wayland")
//! and keep tray, hotkey, and file-manager actions as fallback. Never fake support.

use crate::os::diagnostics::SharedDiagnostics;

pub fn init_linux_drag_diagnostics(diagnostics: &SharedDiagnostics) {
    let session = std::env::var("XDG_SESSION_TYPE")
        .unwrap_or_default()
        .to_ascii_lowercase();
    let has_wayland = !std::env::var("WAYLAND_DISPLAY").unwrap_or_default().is_empty();

    if session == "wayland" || has_wayland {
        diagnostics.set_watcher_status(
            false,
            false,
            "linux-wayland",
            Some(
                "System-wide drag ring is not supported on Wayland. Use the system tray, global hotkey (Ctrl+Shift+D), or file-manager actions instead."
                    .to_string(),
            ),
            None,
        );
    } else {
        diagnostics.set_watcher_status(
            false,
            false,
            "linux-x11",
            Some(
                "Linux desktop uses tray menu, global hotkey (Ctrl+Shift+D), and Nautilus/KDE/desktop file-manager actions; passive X11 background drag hooks are not enabled in this build."
                    .to_string(),
            ),
            None,
        );
    }
}
