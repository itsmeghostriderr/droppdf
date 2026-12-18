pub mod linux_context_menu;
pub mod windows_context_menu;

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
