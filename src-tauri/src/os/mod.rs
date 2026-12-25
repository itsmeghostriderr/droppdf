pub mod diagnostics;
pub mod linux_context_menu;
pub mod linux_drag_watcher;
pub mod office_converter;
pub mod overlay_window;
pub mod ring_state;
pub mod settings_store;
pub mod windows_context_menu;
pub mod windows_drag_watcher;
#[cfg(all(target_os = "windows", feature = "store-msix"))]
pub mod windows_store;

pub fn set_context_menu_enabled(enabled: bool, exe_path: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        return windows_context_menu::set_explorer_context_menu(enabled, exe_path);
    }
    #[cfg(target_os = "linux")]
    {
        return linux_context_menu::set_linux_context_menu(enabled, exe_path);
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        let _ = (enabled, exe_path);
        Ok(())
    }
}

pub fn show_in_folder(path: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(format!("/select,{path}"))
            .spawn()
            .map_err(|e| format!("Failed launching Explorer: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        let parent = std::path::Path::new(path)
            .parent()
            .unwrap_or_else(|| std::path::Path::new("."))
            .to_string_lossy()
            .to_string();
        std::process::Command::new("xdg-open")
            .arg(parent)
            .spawn()
            .map_err(|e| format!("Failed opening folder: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-R", path])
            .spawn()
            .map_err(|e| format!("Failed revealing file in Finder: {e}"))?;
        return Ok(());
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "macos")))]
    {
        let _ = path;
        Ok(())
    }
}

pub fn open_file_with_default_app(path: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", path])
            .spawn()
            .map_err(|e| format!("Failed opening file: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(path)
            .spawn()
            .map_err(|e| format!("Failed opening file: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(path)
            .spawn()
            .map_err(|e| format!("Failed opening file: {e}"))?;
        return Ok(());
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "macos")))]
    {
        let _ = path;
        Ok(())
    }
}
