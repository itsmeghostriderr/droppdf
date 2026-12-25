//! Isolated Linux desktop & file-manager context menu module.
//! Installs user-scoped .desktop entry, Nautilus script, and KDE Dolphin service menu.

#[cfg(target_os = "linux")]
pub fn set_linux_context_menu(enabled: bool, exe_path: &str) -> Result<(), String> {
    use std::fs;
    use std::os::unix::fs::PermissionsExt;
    use std::path::PathBuf;

    let home = std::env::var("HOME").map_err(|_| "HOME environment variable is unset.".to_string())?;
    let home_path = PathBuf::from(home);

    let apps_dir = home_path.join(".local/share/applications");
    let desktop_file = apps_dir.join("droppdf.desktop");

    let nautilus_dir = home_path.join(".local/share/nautilus/scripts");
    let nautilus_script = nautilus_dir.join("Open with DropPDF");

    let kde_dir = home_path.join(".local/share/kio/servicemenus");
    let kde_desktop = kde_dir.join("droppdf-open.desktop");

    if enabled {
        fs::create_dir_all(&apps_dir).map_err(|e| e.to_string())?;
        let desktop_content = format!(
            "[Desktop Entry]\nType=Application\nName=DropPDF\nComment=100% Offline PDF & Image Toolkit\nExec=\"{exe_path}\" %F\nIcon=droppdf\nStartupWMClass=droppdf\nTerminal=false\nCategories=Office;Utility;\nMimeType=application/pdf;image/png;image/jpeg;image/webp;image/svg+xml;application/vnd.openxmlformats-officedocument.wordprocessingml.document;application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;application/vnd.openxmlformats-officedocument.presentationml.presentation;\n"
        );
        fs::write(&desktop_file, desktop_content).map_err(|e| e.to_string())?;

        fs::create_dir_all(&nautilus_dir).map_err(|e| e.to_string())?;
        let script_content = format!("#!/bin/sh\nIFS='\n'\nexec \"{exe_path}\" $NAUTILUS_SCRIPT_SELECTED_FILE_PATHS\n");
        fs::write(&nautilus_script, script_content).map_err(|e| e.to_string())?;
        let mut perms = fs::metadata(&nautilus_script).map_err(|e| e.to_string())?.permissions();
        perms.set_mode(0o755);
        fs::set_permissions(&nautilus_script, perms).map_err(|e| e.to_string())?;

        fs::create_dir_all(&kde_dir).map_err(|e| e.to_string())?;
        let kde_content = format!(
            "[Desktop Entry]\nType=Service\nMimeType=application/pdf;image/png;image/jpeg;image/webp;image/svg+xml;application/vnd.openxmlformats-officedocument.wordprocessingml.document;application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;application/vnd.openxmlformats-officedocument.presentationml.presentation;\nActions=OpenDropPDF;\n\n[Desktop Action OpenDropPDF]\nName=Open with DropPDF\nExec=\"{exe_path}\" %F\n"
        );
        fs::write(&kde_desktop, kde_content).map_err(|e| e.to_string())?;
    } else {
        let _ = fs::remove_file(&desktop_file);
        let _ = fs::remove_file(&nautilus_script);
        let _ = fs::remove_file(&kde_desktop);
    }

    Ok(())
}

#[cfg(not(target_os = "linux"))]
pub fn set_linux_context_menu(_enabled: bool, _exe_path: &str) -> Result<(), String> {
    Ok(())
}
