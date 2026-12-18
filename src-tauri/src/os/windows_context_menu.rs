//! Isolated Windows Explorer right-click context menu module.
//! Writes strictly under HKEY_CURRENT_USER\Software\Classes so no UAC elevation is needed.

#[cfg(target_os = "windows")]
pub fn set_explorer_context_menu(enabled: bool, exe_path: &str) -> Result<(), String> {
    use winreg::enums::*;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let targets = [
        r"Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF",
        r"Software\Classes\SystemFileAssociations\image\shell\DropPDF",
    ];

    if enabled {
        for base in targets {
            let (shell_key, _) = hkcu
                .create_subkey(base)
                .map_err(|e| format!("Failed creating Windows registry key: {e}"))?;
            shell_key
                .set_value("", &"Open with DropPDF Ring")
                .map_err(|e| format!("Failed setting label: {e}"))?;
            shell_key
                .set_value("Icon", &format!("\"{exe_path}\",0"))
                .map_err(|e| format!("Failed setting icon: {e}"))?;

            let (cmd_key, _) = shell_key
                .create_subkey("command")
                .map_err(|e| format!("Failed creating command subkey: {e}"))?;
            cmd_key
                .set_value("", &format!("\"{exe_path}\" \"%1\""))
                .map_err(|e| format!("Failed setting command value: {e}"))?;
        }
    } else {
        for base in targets {
            let _ = hkcu.delete_subkey_all(base);
        }
    }

    Ok(())
}

#[cfg(not(target_os = "windows"))]
pub fn set_explorer_context_menu(_enabled: bool, _exe_path: &str) -> Result<(), String> {
    Ok(())
}
