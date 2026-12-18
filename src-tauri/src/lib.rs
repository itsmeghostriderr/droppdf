mod os;
mod sidecars;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut};

#[derive(Default)]
struct LaunchArgsState(Mutex<Vec<String>>);

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TauriFileDto {
    pub name: String,
    pub mime_type: String,
    pub bytes: Vec<u8>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TauriEnginePayload {
    pub files: Vec<TauriFileDto>,
    pub options: Value,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TauriResultDto {
    pub files: Vec<TauriFileDto>,
    pub summary: String,
    pub warnings: Option<Vec<String>>,
    pub text_preview: Option<String>,
    pub stats: Option<Value>,
}

fn dispatch_sidecar_notice(tool: &str, app: &tauri::AppHandle) -> Result<TauriResultDto, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    let avail = sidecars::sidecar_availability_map(&data_dir);
    Err(format!(
        "Native sidecar handler for '{tool}' is wired. Sidecar availability: {avail:?}. Plug sidecar CLI invocation here for native desktop builds."
    ))
}

#[tauri::command]
fn platform_get_launch_files(state: State<'_, LaunchArgsState>) -> Vec<String> {
    state.0.lock().map(|g| g.clone()).unwrap_or_default()
}

#[tauri::command]
fn platform_read_file_path(path: String) -> Result<TauriFileDto, String> {
    let p = PathBuf::from(&path);
    let bytes = fs::read(&p).map_err(|e| format!("Failed reading {path}: {e}"))?;
    let name = p
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file")
        .to_string();
    let mime_type = if name.to_lowercase().ends_with(".pdf") {
        "application/pdf"
    } else if name.to_lowercase().ends_with(".png") {
        "image/png"
    } else if name.to_lowercase().ends_with(".jpg") || name.to_lowercase().ends_with(".jpeg") {
        "image/jpeg"
    } else {
        "application/octet-stream"
    }
    .to_string();

    Ok(TauriFileDto {
        name,
        mime_type,
        bytes,
    })
}

#[tauri::command]
async fn platform_save_file(app: tauri::AppHandle, name: String, bytes: Vec<u8>) -> Result<(), String> {
    let file_path = app
        .dialog()
        .file()
        .set_file_name(&name)
        .blocking_save_file();

    if let Some(path) = file_path {
        if let Some(p) = path.as_path() {
            fs::write(p, bytes).map_err(|e| format!("Failed saving file: {e}"))?;
        }
    }
    Ok(())
}

#[tauri::command]
fn platform_toggle_context_menu(enabled: bool) -> Result<(), String> {
    let exe = std::env::current_exe()
        .map_err(|e| e.to_string())?
        .to_string_lossy()
        .to_string();
    os::set_context_menu_enabled(enabled, &exe)
}

#[tauri::command]
fn platform_sidecar_status(app: tauri::AppHandle) -> HashMap<String, bool> {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."));
    sidecars::sidecar_availability_map(&data_dir)
}

macro_rules! define_engine_cmd {
    ($fn_name:ident, $tool_key:expr) => {
        #[tauri::command]
        fn $fn_name(app: tauri::AppHandle, _payload: TauriEnginePayload) -> Result<TauriResultDto, String> {
            dispatch_sidecar_notice($tool_key, &app)
        }
    };
}

define_engine_cmd!(engine_merge, "merge");
define_engine_cmd!(engine_split, "split");
define_engine_cmd!(engine_rotate, "rotate");
define_engine_cmd!(engine_reorder, "reorder");
define_engine_cmd!(engine_delete_pages, "deletePages");
define_engine_cmd!(engine_compress, "compress");
define_engine_cmd!(engine_images_to_pdf, "imagesToPdf");
define_engine_cmd!(engine_pdf_to_images, "pdfToImages");
define_engine_cmd!(engine_protect, "protect");
define_engine_cmd!(engine_unlock, "unlock");
define_engine_cmd!(engine_watermark, "watermark");
define_engine_cmd!(engine_page_numbers, "pageNumbers");
define_engine_cmd!(engine_edit_metadata, "editMetadata");
define_engine_cmd!(engine_flatten, "flatten");
define_engine_cmd!(engine_annotate, "annotate");
define_engine_cmd!(engine_ocr, "ocr");
define_engine_cmd!(engine_extract_text, "extractText");
define_engine_cmd!(engine_pdf_to_word, "pdfToWord");
define_engine_cmd!(engine_pdf_to_excel, "pdfToExcel");
define_engine_cmd!(engine_office_to_pdf, "officeToPdf");
define_engine_cmd!(engine_image_resize, "imageResize");
define_engine_cmd!(engine_image_compress, "imageCompress");
define_engine_cmd!(engine_image_convert, "imageConvert");
define_engine_cmd!(engine_remove_background, "removeBackground");

pub fn run() {
    let args: Vec<String> = std::env::args().skip(1).filter(|a| !a.starts_with('-')).collect();

    tauri::Builder::default()
        .manage(LaunchArgsState(Mutex::new(args)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            // System tray with Open & Quit actions
            let show_item = MenuItem::with_id(app, "show", "Open DropPDF Ring", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit DropPDF", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                });
            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            let _tray = tray_builder.build(app)?;

            // Global shortcut Ctrl+Shift+D opens DropPDF window and summons drop ring
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyD);
            let handle = app.handle().clone();
            app.global_shortcut().on_shortcut(shortcut, move |_app, _sc, _ev| {
                if let Some(win) = handle.get_webview_window("main") {
                    let _ = win.show();
                    let _ = win.set_focus();
                    let _ = win.emit("droppdf://open-ring", ());
                }
            })?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            platform_get_launch_files,
            platform_read_file_path,
            platform_save_file,
            platform_toggle_context_menu,
            platform_sidecar_status,
            engine_merge,
            engine_split,
            engine_rotate,
            engine_reorder,
            engine_delete_pages,
            engine_compress,
            engine_images_to_pdf,
            engine_pdf_to_images,
            engine_protect,
            engine_unlock,
            engine_watermark,
            engine_page_numbers,
            engine_edit_metadata,
            engine_flatten,
            engine_annotate,
            engine_ocr,
            engine_extract_text,
            engine_pdf_to_word,
            engine_pdf_to_excel,
            engine_office_to_pdf,
            engine_image_resize,
            engine_image_compress,
            engine_image_convert,
            engine_remove_background,
        ])
        .run(tauri::generate_context!())
        .expect("error while running DropPDF desktop application");
}
