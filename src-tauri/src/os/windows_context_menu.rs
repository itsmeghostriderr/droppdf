//! Isolated Windows Explorer right-click cascading submenu module.
//! Writes strictly under HKEY_CURRENT_USER\Software\Classes so no UAC elevation is needed.

#[cfg(target_os = "windows")]
pub fn set_explorer_context_menu(enabled: bool, exe_path: &str) -> Result<(), String> {
    use winreg::enums::*;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let pdf_base = r"Software\Classes\SystemFileAssociations\.pdf\shell\DropPDF";
    let img_base = r"Software\Classes\SystemFileAssociations\image\shell\DropPDF";

    if enabled {
        let pdf_items = [
            ("01Merge", "Merge", format!("\"{exe_path}\" --tool merge \"%1\"")),
            ("02Compress", "Compress", format!("\"{exe_path}\" --tool compress \"%1\"")),
            ("03ToWord", "Convert to Word", format!("\"{exe_path}\" --tool pdfToWord \"%1\"")),
            ("04OCR", "OCR", format!("\"{exe_path}\" --tool ocr \"%1\"")),
            ("05Open", "Open with DropPDF", format!("\"{exe_path}\" \"%1\"")),
        ];
        write_cascading_menu(&hkcu, pdf_base, exe_path, &pdf_items)?;

        let img_items = [
            ("01Compress", "Compress", format!("\"{exe_path}\" --tool imageCompress \"%1\"")),
            ("02OCR", "OCR", format!("\"{exe_path}\" --tool ocr \"%1\"")),
            ("03Open", "Open with DropPDF", format!("\"{exe_path}\" \"%1\"")),
        ];
        write_cascading_menu(&hkcu, img_base, exe_path, &img_items)?;
    } else {
        let _ = hkcu.delete_subkey_all(pdf_base);
        let _ = hkcu.delete_subkey_all(img_base);
    }

    Ok(())
}

#[cfg(target_os = "windows")]
fn write_cascading_menu(
    hkcu: &winreg::RegKey,
    base_path: &str,
    exe_path: &str,
    items: &[(&str, &str, String)],
) -> Result<(), String> {
    let (shell_key, _) = hkcu
        .create_subkey(base_path)
        .map_err(|e| format!("Failed creating Windows registry key: {e}"))?;
    shell_key
        .set_value("MUIVerb", &"DropPDF")
        .map_err(|e| format!("Failed setting MUIVerb: {e}"))?;
    shell_key
        .set_value("Icon", &format!("\"{exe_path}\",0"))
        .map_err(|e| format!("Failed setting icon: {e}"))?;
    shell_key
        .set_value("SubCommands", &"")
        .map_err(|e| format!("Failed setting SubCommands: {e}"))?;

    for (sub_id, label, cmd) in items {
        let item_path = format!(r"{base_path}\shell\{sub_id}");
        let (item_key, _) = hkcu
            .create_subkey(&item_path)
            .map_err(|e| format!("Failed creating submenu key {sub_id}: {e}"))?;
        item_key
            .set_value("", label)
            .map_err(|e| format!("Failed setting submenu label {sub_id}: {e}"))?;

        let (cmd_key, _) = item_key
            .create_subkey("command")
            .map_err(|e| format!("Failed creating submenu command key {sub_id}: {e}"))?;
        cmd_key
            .set_value("", cmd)
            .map_err(|e| format!("Failed setting submenu command {sub_id}: {e}"))?;
    }
    Ok(())
}

#[cfg(not(target_os = "windows"))]
pub fn set_explorer_context_menu(_enabled: bool, _exe_path: &str) -> Result<(), String> {
    Ok(())
}
