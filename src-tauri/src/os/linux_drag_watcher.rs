//! Linux session detection & honest Wayland/X11 watcher diagnostics.
//! Linux does not have a portable file-manager-independent API for reading global drag payloads.
//! Report the X11/Wayland limitation and keep the configured shortcut as a fallback.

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
                "Wayland does not allow this app to observe another app's global drag or selected-file payload. Use the app window drop zone or the configured shortcut instead."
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
                "This build cannot read global drag payloads on X11: file selection access is file-manager-specific and no portable watcher is configured. Use the app window drop zone or the configured shortcut instead."
                    .to_string(),
            ),
            None,
        );
    }
}
