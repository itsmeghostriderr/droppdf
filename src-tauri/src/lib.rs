mod os;
mod sidecars;

use os::diagnostics::{DiagnosticsSnapshot, SharedDiagnostics};
use os::overlay_window::{
    create_overlay_window_once, get_overlay_extra_diagnostics, hide_ring, minimize_overlay,
    record_overlay_open_in_app, record_overlay_tool_option_names, record_popover_activity,
    restore_overlay, set_overlay_dropping, set_overlay_focusable, set_overlay_popup_size,
    set_overlay_state, show_ring_at, start_overlay_drag, OverlayExtraDiagnostics,
    OverlayRuntimeFlags,
};
use os::ring_state::{classify_selection, FileGroup, RingHideReason};
use os::settings_store::{load_settings, save_settings, DesktopRingSettings};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::str::FromStr;
use std::sync::{Arc, Mutex};
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::window::{ProgressBarState, ProgressBarStatus};
use tauri::{
    AppHandle, DragDropEvent, Emitter, Manager, RunEvent, State, UserAttentionType, WindowEvent,
};
#[cfg(not(all(target_os = "windows", feature = "store-msix")))]
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use tauri_plugin_opener::OpenerExt;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LaunchRequestDto {
    pub paths: Vec<String>,
    pub tool_id: Option<String>,
    pub options: Option<Value>,
}

#[derive(Default)]
struct LaunchRequestState(Mutex<LaunchRequestDto>);

struct AppSettingsState(Arc<Mutex<DesktopRingSettings>>);

struct TrayMenuHandles {
    ring_toggle: CheckMenuItem<tauri::Wry>,
    pause_1h: CheckMenuItem<tauri::Wry>,
}

struct RegisteredHotkeyState(Mutex<Option<Shortcut>>);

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

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct MainOpenRequestPayload {
    tool_id: Option<String>,
    paths: Vec<String>,
    open_settings_ring: bool,
    options: Option<Value>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenToolWithFilesEventPayload {
    tool_id: String,
    paths: Vec<String>,
    options: Option<Value>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct MainDragEventPayload {
    #[serde(rename = "type")]
    kind: String,
    paths: Vec<String>,
    x: f64,
    y: f64,
}

#[derive(Debug, Clone, Serialize)]
struct FullDiagnosticsSnapshot {
    #[serde(flatten)]
    base: DiagnosticsSnapshot,
    #[serde(flatten)]
    extra: OverlayExtraDiagnostics,
}

#[derive(Debug, Clone)]
struct ParsedArgs {
    tray_only: bool,
    tool_id: Option<String>,
    paths: Vec<String>,
}

fn parse_cli_args(raw_args: &[String]) -> ParsedArgs {
    let mut tray_only = false;
    let mut tool_id: Option<String> = None;
    let mut paths: Vec<String> = Vec::new();
    let mut i = 0;
    while i < raw_args.len() {
        let arg = &raw_args[i];
        if arg == "--tray" || arg == "--minimized" || arg == "--autostart" {
            tray_only = true;
        } else if arg == "--tool" {
            if let Some(next) = raw_args.get(i + 1) {
                tool_id = Some(next.clone());
                i += 1;
            }
        } else if !arg.starts_with('-') && Path::new(arg).exists() {
            paths.push(arg.clone());
        }
        i += 1;
    }
    ParsedArgs {
        tray_only,
        tool_id,
        paths,
    }
}

fn app_data_dir_or_cwd(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
}

fn sync_tray_items(app: &AppHandle, settings: &DesktopRingSettings) {
    if let Some(handles) = app.try_state::<TrayMenuHandles>() {
        let _ = handles.ring_toggle.set_checked(settings.enabled);
        let now_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        let paused = settings.paused_until.map(|u| u > now_ms).unwrap_or(false);
        let _ = handles.pause_1h.set_checked(paused);
        let _ = handles.pause_1h.set_text(if paused {
            "Resume ring (paused)"
        } else {
            "Pause ring for 1 hour"
        });
    }
}

fn parse_shortcut(hotkey: &str) -> Result<Shortcut, String> {
    let normalized = hotkey.replace("Ctrl+", "CommandOrControl+");
    Shortcut::from_str(&normalized)
        .map_err(|error| format!("Invalid global hotkey '{hotkey}': {error}"))
}

fn register_active_hotkey(app: &AppHandle, hotkey_str: &str) -> Result<(), String> {
    let next = if hotkey_str.trim().is_empty() {
        None
    } else {
        Some(parse_shortcut(hotkey_str)?)
    };
    let state = app.state::<RegisteredHotkeyState>();
    let mut prev_guard = state.0.lock().map_err(|_| "Hotkey mutex poisoned".to_string())?;
    if prev_guard.as_ref() == next.as_ref() {
        return Ok(());
    }

    if let Some(shortcut) = next.as_ref() {
        let handle = app.clone();
        app.global_shortcut()
            .on_shortcut(shortcut.clone(), move |_app, _shortcut, event| {
                if event.state() != ShortcutState::Pressed {
                    return;
                }
                if handle
                    .state::<OverlayRuntimeFlags>()
                    .visible
                    .load(std::sync::atomic::Ordering::SeqCst)
                {
                    hide_ring(&handle, RingHideReason::HotkeyToggle);
                    return;
                }
                let selected = os::windows_drag_watcher::get_foreground_explorer_selection();
                let (cx, cy) = os::windows_drag_watcher::get_cursor_position();
                let current_settings = handle
                    .state::<AppSettingsState>()
                    .0
                    .lock()
                    .map(|g| g.clone())
                    .unwrap_or_default();

                if let Some((group, valid_paths)) = classify_selection(&selected) {
                    let _ = show_ring_at(
                        &handle,
                        cx,
                        cy,
                        valid_paths,
                        group,
                        current_settings,
                        None,
                        false,
                    );
                } else {
                    let _ = show_ring_at(
                        &handle,
                        cx,
                        cy,
                        Vec::new(),
                        FileGroup::Pdf,
                        current_settings,
                        None,
                        false,
                    );
                }
            })
            .map_err(|e| format!("Failed registering global hotkey '{hotkey_str}': {e}"))?;
    }

    if let Some(previous) = prev_guard.as_ref() {
        if let Err(error) = app.global_shortcut().unregister(previous.clone()) {
            if let Some(shortcut) = next.as_ref() {
                let _ = app.global_shortcut().unregister(shortcut.clone());
            }
            return Err(format!("Failed unregistering previous global hotkey: {error}"));
        }
    }
    *prev_guard = next;
    Ok(())
}

fn show_main_window_with_request(
    app: &AppHandle,
    tool_id: Option<String>,
    paths: Vec<String>,
    open_settings_ring: bool,
    options: Option<Value>,
) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_skip_taskbar(false);
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        if let Some(ref tid) = tool_id {
            let _ = win.emit(
                "open-tool-with-files",
                OpenToolWithFilesEventPayload {
                    tool_id: tid.clone(),
                    paths: paths.clone(),
                    options: options.clone(),
                },
            );
        }
        if tool_id.is_some() || !paths.is_empty() || open_settings_ring {
            let _ = win.emit(
                "droppdf://main-open-request",
                MainOpenRequestPayload {
                    tool_id,
                    paths,
                    open_settings_ring,
                    options,
                },
            );
        }
    }
}

fn handle_incoming_launch_args(app: &AppHandle, parsed: ParsedArgs) {
    if !parsed.paths.is_empty() {
        let current_settings = app
            .state::<AppSettingsState>()
            .0
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default();
        let (cx, cy) = os::windows_drag_watcher::get_cursor_position();

        if let Some((group, valid_paths)) = classify_selection(&parsed.paths) {
            let _ = show_ring_at(
                app,
                cx,
                cy,
                valid_paths,
                group,
                current_settings,
                parsed.tool_id,
                false,
            );
        } else {
            show_main_window_with_request(app, parsed.tool_id, parsed.paths, false, None);
        }
        return;
    }

    if !parsed.tray_only {
        show_main_window_with_request(app, parsed.tool_id, Vec::new(), false, None);
    }
}

fn dispatch_sidecar_notice(tool: &str, app: &AppHandle) -> Result<TauriResultDto, String> {
    let data_dir = app_data_dir_or_cwd(app);
    let avail = sidecars::sidecar_availability_map(&data_dir);
    Err(format!(
        "Native sidecar handler for '{tool}' is wired. Sidecar availability: {avail:?}. Falling back to local WASM engine."
    ))
}

#[tauri::command]
fn platform_get_launch_files(state: State<'_, LaunchRequestState>) -> Vec<String> {
    state
        .0
        .lock()
        .map(|g| g.paths.clone())
        .unwrap_or_default()
}

#[tauri::command]
fn platform_get_launch_request(state: State<'_, LaunchRequestState>) -> LaunchRequestDto {
    state.0.lock().map(|g| g.clone()).unwrap_or_default()
}

fn normalize_dropped_path(path: &Path) -> String {
    let raw = path.to_string_lossy().to_string();
    if let Some(rest) = raw.strip_prefix("file://") {
        let without_host = rest.strip_prefix("localhost").unwrap_or(rest);
        let mut decoded = Vec::with_capacity(without_host.len());
        let bytes = without_host.as_bytes();
        let mut i = 0;
        while i < bytes.len() {
            if bytes[i] == b'%' && i + 2 < bytes.len() {
                if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                    if let Ok(b) = u8::from_str_radix(hex, 16) {
                        decoded.push(b);
                        i += 3;
                        continue;
                    }
                }
            }
            decoded.push(bytes[i]);
            i += 1;
        }
        let s = String::from_utf8_lossy(&decoded).to_string();
        #[cfg(target_os = "windows")]
        {
            let trimmed = s.strip_prefix('/').unwrap_or(&s);
            return trimmed.replace('/', "\\");
        }
        #[cfg(not(target_os = "windows"))]
        {
            return s;
        }
    }
    raw
}

#[tauri::command]
async fn platform_read_file_path(path: String) -> Result<TauriFileDto, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let p = PathBuf::from(&path);
        let bytes = fs::read(&p).map_err(|e| format!("Failed reading {path}: {e}"))?;
        let name = p
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("file")
            .to_string();
        let lower = name.to_lowercase();
        let mime_type = if lower.ends_with(".pdf") {
            "application/pdf"
        } else if lower.ends_with(".png") {
            "image/png"
        } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
            "image/jpeg"
        } else if lower.ends_with(".webp") {
            "image/webp"
        } else if lower.ends_with(".bmp") {
            "image/bmp"
        } else if lower.ends_with(".heic") || lower.ends_with(".heif") {
            "image/heic"
        } else if lower.ends_with(".svg") {
            "image/svg+xml"
        } else if lower.ends_with(".docx") {
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        } else if lower.ends_with(".xlsx") {
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        } else if lower.ends_with(".xls") {
            "application/vnd.ms-excel"
        } else if lower.ends_with(".pptx") {
            "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        } else if lower.ends_with(".csv") {
            "text/csv"
        } else {
            "application/octet-stream"
        }
        .to_string();

        Ok(TauriFileDto {
            name,
            mime_type,
            bytes,
        })
    })
    .await
    .map_err(|e| format!("File read task failed: {e}"))?
}

#[tauri::command]
async fn platform_save_file(app: AppHandle, name: String, bytes: Vec<u8>) -> Result<(), String> {
    let file_path = app
        .dialog()
        .file()
        .set_file_name(&name)
        .blocking_save_file();

    if let Some(path) = file_path {
        if let Some(p) = path.as_path().map(|p| p.to_path_buf()) {
            tauri::async_runtime::spawn_blocking(move || {
                fs::write(&p, &bytes).map_err(|e| format!("Failed saving file: {e}"))?;
                drop(bytes);
                Ok::<(), String>(())
            })
            .await
            .map_err(|e| format!("File save task failed: {e}"))??;
        }
    }
    Ok(())
}

#[tauri::command]
async fn platform_save_output_beside(
    source_path: String,
    suffix: String,
    suggested_name: String,
    bytes: Vec<u8>,
    output_folder_mode: String,
    custom_output_folder: String,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let src = Path::new(&source_path);
        let target_dir = if output_folder_mode == "custom" && !custom_output_folder.trim().is_empty()
        {
            let custom = PathBuf::from(custom_output_folder.trim());
            fs::create_dir_all(&custom)
                .map_err(|e| format!("Failed creating output folder: {e}"))?;
            custom
        } else {
            src.parent()
                .map(|p| p.to_path_buf())
                .unwrap_or_else(|| PathBuf::from("."))
        };

        let src_stem = src
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("output");

        let out_ext = Path::new(&suggested_name)
            .extension()
            .and_then(|e| e.to_str())
            .filter(|e| !e.is_empty())
            .or_else(|| src.extension().and_then(|e| e.to_str()))
            .unwrap_or("pdf");

        let clean_suffix = suffix.as_str();

        let mut candidate = target_dir.join(format!("{src_stem}{clean_suffix}.{out_ext}"));
        let mut counter = 1u32;
        while candidate.exists() {
            candidate = target_dir.join(format!("{src_stem}{clean_suffix} ({counter}).{out_ext}"));
            counter += 1;
        }

        fs::write(&candidate, &bytes).map_err(|e| format!("Failed writing output file: {e}"))?;
        drop(bytes);
        Ok(candidate.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| format!("Output save task failed: {e}"))?
}

#[tauri::command]
fn platform_is_store_build() -> bool {
    os::office_converter::is_store_msix_build()
}

#[tauri::command]
async fn platform_convert_office_to_pdf(
    app: AppHandle,
    file_name: String,
    bytes: Vec<u8>,
    options: Option<os::office_converter::NativeOfficeConvertOptions>,
) -> Result<os::office_converter::NativeOfficeConvertResponse, String> {
    let data_dir = app_data_dir_or_cwd(&app);
    let opts = options.unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || {
        os::office_converter::convert_office_to_pdf_native(data_dir, &file_name, &bytes, &opts)
    })
    .await
    .map_err(|e| format!("Native Office conversion task failed: {e}"))
}

#[tauri::command]
fn platform_set_taskbar_progress(
    app: AppHandle,
    status: String,
    progress: Option<u64>,
) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("main") {
        let pb_status = match status.as_str() {
            "normal" => ProgressBarStatus::Normal,
            "indeterminate" => ProgressBarStatus::Indeterminate,
            "error" => ProgressBarStatus::Error,
            "paused" => ProgressBarStatus::Paused,
            _ => ProgressBarStatus::None,
        };
        let clamped = progress.map(|p| p.min(100));
        let _ = win.set_progress_bar(ProgressBarState {
            status: Some(pb_status),
            progress: clamped,
        });
    }
    Ok(())
}

#[tauri::command]
fn platform_request_attention(app: AppHandle, critical: Option<bool>) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("main") {
        let kind = if critical.unwrap_or(false) {
            UserAttentionType::Critical
        } else {
            UserAttentionType::Informational
        };
        let _ = win.request_user_attention(Some(kind));
    }
    Ok(())
}

#[tauri::command]
fn platform_notify(title: String, body: String) -> Result<bool, String> {
    let safe_title: String = title.chars().take(120).collect();
    let safe_body: String = body.chars().take(360).collect();

    #[cfg(target_os = "linux")]
    {
        std::thread::spawn(move || {
            let _ = std::process::Command::new("notify-send")
                .args(["--app-name=DropPDF", &safe_title, &safe_body])
                .status();
        });
        return Ok(true);
    }

    #[cfg(all(target_os = "windows", feature = "store-msix"))]
    {
        std::thread::spawn(move || {
            let _ = os::windows_store::show_packaged_toast(&safe_title, &safe_body);
        });
        return Ok(true);
    }

    #[cfg(all(target_os = "windows", not(feature = "store-msix")))]
    {
        std::thread::spawn(move || {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            let ps_script = r#"
$title = $env:DROPPDF_NOTIFY_TITLE
$body = $env:DROPPDF_NOTIFY_BODY
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null
$template = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
$texts = $template.GetElementsByTagName('text')
$texts.Item(0).AppendChild($template.CreateTextNode($title)) > $null
$texts.Item(1).AppendChild($template.CreateTextNode($body)) > $null
$toast = [Windows.UI.Notifications.ToastNotification]::new($template)
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('com.droppdf.app').Show($toast)
"#;
            let _ = std::process::Command::new("powershell")
                .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", ps_script])
                .env("DROPPDF_NOTIFY_TITLE", &safe_title)
                .env("DROPPDF_NOTIFY_BODY", &safe_body)
                .creation_flags(CREATE_NO_WINDOW)
                .status();
        });
        return Ok(true);
    }

    #[cfg(not(any(target_os = "linux", target_os = "windows")))]
    {
        let _ = (safe_title, safe_body);
        Ok(false)
    }
}

fn is_allowed_external_host(host: &str) -> bool {
    matches!(
        host,
        "droppdf.pages.dev"
            | "buymeacoffee.com"
            | "www.buymeacoffee.com"
            | "aryanvirani-portfolio.vercel.app"
            | "github.com"
            | "objects.githubusercontent.com"
            | "release-assets.githubusercontent.com"
            | "instagram.com"
            | "www.instagram.com"
            | "facebook.com"
            | "www.facebook.com"
            | "x.com"
            | "www.x.com"
            | "threads.com"
            | "www.threads.com"
    )
}

fn validate_external_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 2048 {
        return Err("Invalid external URL.".to_string());
    }
    if trimmed.chars().any(|c| c.is_control() || c.is_whitespace()) {
        return Err("External URL contains invalid whitespace or control characters.".to_string());
    }

    let lower = trimmed.to_ascii_lowercase();
    if lower.starts_with("mailto:") {
        let rest = &trimmed[7..];
        let addr = rest.split('?').next().unwrap_or("");
        let mut parts = addr.split('@');
        let local = parts.next().unwrap_or("");
        let domain = parts.next().unwrap_or("");
        if local.is_empty()
            || domain.is_empty()
            || parts.next().is_some()
            || !domain.contains('.')
            || addr.contains(['/', '\\'])
        {
            return Err("Invalid mailto address.".to_string());
        }
        return Ok(trimmed.to_string());
    }

    if !lower.starts_with("https://") {
        return Err("Only HTTPS and mailto links are allowed.".to_string());
    }

    let after_scheme = &lower[8..];
    let authority = after_scheme.split(['/', '?', '#']).next().unwrap_or("");
    if authority.is_empty() || authority.contains('@') {
        return Err("Invalid HTTPS host.".to_string());
    }
    let host = authority.split(':').next().unwrap_or("");
    if !is_allowed_external_host(host) {
        return Err(format!("External host is not allowlisted: {host}"));
    }

    Ok(trimmed.to_string())
}

#[tauri::command]
fn platform_open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    let clean = validate_external_url(&url)?;
    #[cfg(target_os = "linux")]
    if std::env::var_os("APPIMAGE").is_some() {
        if std::process::Command::new("xdg-open")
            .env_remove("LD_LIBRARY_PATH")
            .env_remove("APPIMAGE")
            .arg(&clean)
            .spawn()
            .is_ok()
        {
            return Ok(());
        }
    }
    app.opener()
        .open_url(&clean, None::<&str>)
        .map_err(|e| format!("Failed opening external URL: {e}"))
}

#[tauri::command]
fn platform_open_file_path(path: String) -> Result<(), String> {
    os::open_file_with_default_app(&path)
}

#[tauri::command]
fn platform_show_in_folder(path: String) -> Result<(), String> {
    os::show_in_folder(&path)
}

#[tauri::command]
fn platform_delete_file_undo(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if p.exists() && p.is_file() {
        fs::remove_file(p).map_err(|e| format!("Failed removing file for undo: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
async fn platform_pick_output_folder(app: AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|p| p.as_path().map(|pb| pb.to_string_lossy().to_string()))
}

fn is_autostart_enabled_impl(app: &AppHandle) -> bool {
    #[cfg(all(target_os = "windows", feature = "store-msix"))]
    {
        let _ = app;
        return os::windows_store::is_startup_task_enabled();
    }
    #[cfg(not(all(target_os = "windows", feature = "store-msix")))]
    {
        app.autolaunch().is_enabled().unwrap_or(false)
    }
}

fn set_autostart_enabled_impl(app: &AppHandle, enabled: bool) -> Result<bool, String> {
    #[cfg(all(target_os = "windows", feature = "store-msix"))]
    {
        let _ = app;
        return os::windows_store::set_startup_task_enabled(enabled);
    }
    #[cfg(not(all(target_os = "windows", feature = "store-msix")))]
    {
        let autostart = app.autolaunch();
        if enabled {
            autostart
                .enable()
                .map_err(|e| format!("Failed enabling autostart: {e}"))?;
        } else {
            autostart
                .disable()
                .map_err(|e| format!("Failed disabling autostart: {e}"))?;
        }
        Ok(autostart.is_enabled().unwrap_or(enabled))
    }
}

#[tauri::command]
fn platform_toggle_context_menu(enabled: bool) -> Result<(), String> {
    #[cfg(all(target_os = "windows", feature = "store-msix"))]
    {
        let _ = enabled;
        return Err(
            "Microsoft Store packages cannot write legacy HKCU Explorer context menu registry keys. Use Windows file associations (Open with -> DropPDF) until packaged IExplorerCommand support is added."
                .to_string(),
        );
    }
    #[cfg(not(all(target_os = "windows", feature = "store-msix")))]
    {
        let exe = std::env::current_exe()
            .map_err(|e| e.to_string())?
            .to_string_lossy()
            .to_string();
        os::set_context_menu_enabled(enabled, &exe)
    }
}

#[tauri::command]
fn platform_sidecar_status(app: AppHandle) -> HashMap<String, bool> {
    let data_dir = app_data_dir_or_cwd(&app);
    sidecars::sidecar_availability_map(&data_dir)
}

#[tauri::command]
fn platform_get_ring_settings(state: State<'_, AppSettingsState>) -> DesktopRingSettings {
    state.0.lock().map(|g| g.clone()).unwrap_or_default()
}

#[tauri::command]
fn platform_save_ring_settings(
    app: AppHandle,
    state: State<'_, AppSettingsState>,
    diagnostics: State<'_, SharedDiagnostics>,
    settings: DesktopRingSettings,
) -> Result<DesktopRingSettings, String> {
    let prev_hotkey = state
        .0
        .lock()
        .map_err(|_| "Settings mutex poisoned".to_string())?
        .hotkey
        .clone();

    let data_dir = app_data_dir_or_cwd(&app);
    if prev_hotkey != settings.hotkey {
        if let Err(error) = register_active_hotkey(&app, &settings.hotkey) {
            diagnostics.record_error(&error);
            return Err(error);
        }
    }
    if let Err(error) = save_settings(&data_dir, &settings) {
        if prev_hotkey != settings.hotkey {
            if let Err(restore_error) = register_active_hotkey(&app, &prev_hotkey) {
                diagnostics.record_error(&format!(
                    "Could not restore the prior global hotkey after settings save failed: {restore_error}"
                ));
            }
        }
        return Err(error);
    }

    if let Ok(mut guard) = state.0.lock() {
        *guard = settings.clone();
    }

    // Sync autostart setting cleanly
    let _ = set_autostart_enabled_impl(&app, settings.start_with_windows);

    sync_tray_items(&app, &settings);
    let _ = app.emit("droppdf://ring-settings-changed", &settings);
    Ok(settings)
}

#[tauri::command]
fn platform_get_ring_diagnostics(
    app: AppHandle,
    diagnostics: State<'_, SharedDiagnostics>,
) -> FullDiagnosticsSnapshot {
    let autostart_enabled = is_autostart_enabled_impl(&app);
    FullDiagnosticsSnapshot {
        base: diagnostics.snapshot(autostart_enabled),
        extra: get_overlay_extra_diagnostics(&app),
    }
}

#[tauri::command]
fn platform_file_exists(path: String) -> bool {
    !path.trim().is_empty() && Path::new(&path).is_file()
}

#[tauri::command]
fn platform_write_diagnostics_log(
    app: AppHandle,
    diagnostics: State<'_, SharedDiagnostics>,
) -> Result<String, String> {
    let autostart_enabled = is_autostart_enabled_impl(&app);
    diagnostics.write_full_snapshot_to_log(autostart_enabled)
}

#[tauri::command]
fn platform_test_ring_now(
    app: AppHandle,
    state: State<'_, AppSettingsState>,
) -> Result<(), String> {
    let (cx, cy) = os::windows_drag_watcher::get_cursor_position();
    let settings = state.0.lock().map(|g| g.clone()).unwrap_or_default();
    show_ring_at(
        &app,
        cx,
        cy,
        vec!["Sample_Tax_Return.pdf".to_string()],
        FileGroup::Pdf,
        settings,
        None,
        false,
    )
}

#[tauri::command]
fn platform_set_autostart(
    app: AppHandle,
    state: State<'_, AppSettingsState>,
    enabled: bool,
) -> Result<bool, String> {
    let applied = set_autostart_enabled_impl(&app, enabled)?;

    if let Ok(mut guard) = state.0.lock() {
        guard.start_with_windows = applied;
        guard.first_run_autostart_prompted = true;
        let data_dir = app_data_dir_or_cwd(&app);
        let _ = save_settings(&data_dir, &guard);
        let _ = app.emit("droppdf://ring-settings-changed", &*guard);
    }

    Ok(applied)
}

#[tauri::command]
fn platform_is_autostart_enabled(app: AppHandle) -> bool {
    is_autostart_enabled_impl(&app)
}

#[tauri::command]
fn platform_update_global_hotkey(
    app: AppHandle,
    diagnostics: State<'_, SharedDiagnostics>,
    hotkey: String,
) -> Result<(), String> {
    let res = register_active_hotkey(&app, &hotkey);
    if let Err(ref e) = res {
        diagnostics.record_error(e);
    }
    res
}

#[tauri::command]
fn platform_open_main_window(
    app: AppHandle,
    tool_id: Option<String>,
    paths: Vec<String>,
    open_settings_ring: bool,
    options: Option<Value>,
) {
    show_main_window_with_request(&app, tool_id, paths, open_settings_ring, options);
}

#[tauri::command]
fn platform_hide_overlay_window(app: AppHandle, reason: Option<String>) {
    let reason = match reason.as_deref() {
        Some("escape") => RingHideReason::Escape,
        Some("outside-click") => RingHideReason::OutsideClick,
        Some("cancel") => RingHideReason::Cancel,
        Some("result-timeout") => RingHideReason::ResultTimeout,
        Some("popover-inactivity-timeout") => RingHideReason::PopoverInactivityTimeout,
        Some("focus-failed-fallback") => RingHideReason::FocusFailedFallback,
        Some("drop-on-segment") => RingHideReason::DropOnSegment,
        Some("drop-on-center") => RingHideReason::DropOnCenter,
        Some("drop-outside") => RingHideReason::DropOutside,
        _ => RingHideReason::FrontendClose,
    };
    hide_ring(&app, reason);
}

#[tauri::command]
fn platform_set_overlay_focusable(app: AppHandle, focusable: bool) -> Result<bool, String> {
    set_overlay_focusable(&app, focusable)
}

#[tauri::command]
fn platform_set_overlay_dropping(app: AppHandle, dropping: bool) {
    set_overlay_dropping(&app, dropping);
}

#[tauri::command]
fn platform_set_overlay_state(app: AppHandle, state: String, result_hovered: Option<bool>) {
    set_overlay_state(&app, &state, result_hovered.unwrap_or(false));
}

#[tauri::command]
fn platform_set_overlay_popup_size(
    app: AppHandle,
    width: f64,
    height: f64,
    title: Option<String>,
) -> Result<(), String> {
    set_overlay_popup_size(&app, width, height, title)
}

#[tauri::command]
fn platform_start_overlay_drag(app: AppHandle) -> Result<(), String> {
    start_overlay_drag(&app)
}

#[tauri::command]
fn platform_minimize_overlay(app: AppHandle) -> Result<(), String> {
    minimize_overlay(&app)
}

#[tauri::command]
fn platform_restore_overlay(app: AppHandle) -> Result<(), String> {
    restore_overlay(&app)
}

#[tauri::command]
fn platform_record_popover_activity(app: AppHandle) {
    record_popover_activity(&app);
}

#[tauri::command]
fn platform_record_open_in_app(app: AppHandle, tool_id: String, option_names: Vec<String>) {
    record_overlay_open_in_app(&app, tool_id, option_names);
}

#[tauri::command]
fn platform_record_ring_highlight(
    diagnostics: State<'_, SharedDiagnostics>,
    segment: Option<String>,
) {
    diagnostics.record_highlighted_segment(segment.as_deref());
}

#[tauri::command]
fn platform_record_ring_drop_result(
    app: AppHandle,
    diagnostics: State<'_, SharedDiagnostics>,
    tool: Option<String>,
    result: String,
    option_names: Option<Vec<String>>,
) {
    if let Some(names) = option_names {
        record_overlay_tool_option_names(&app, names);
    }
    diagnostics.record_drop_outcome(tool.as_deref(), &result);
}

macro_rules! define_engine_cmd {
    ($fn_name:ident, $tool_key:expr) => {
        #[tauri::command]
        fn $fn_name(app: AppHandle, _payload: TauriEnginePayload) -> Result<TauriResultDto, String> {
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
    let raw_args: Vec<String> = std::env::args().skip(1).collect();
    let parsed_initial = parse_cli_args(&raw_args);
    let initial_req = LaunchRequestDto {
        paths: parsed_initial.paths.clone(),
        tool_id: parsed_initial.tool_id.clone(),
        options: None,
    };

    let mut builder = tauri::Builder::default();

    // 1. Single instance must be registered first so secondary launches forward args cleanly
    builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
        let forwarded = parse_cli_args(if args.len() > 1 { &args[1..] } else { &[] });
        handle_incoming_launch_args(app, forwarded);
    }));

    builder = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--tray"]),
        ))
        .manage(LaunchRequestState(Mutex::new(initial_req)))
        .manage(OverlayRuntimeFlags::default())
        .manage(RegisteredHotkeyState(Mutex::new(None)));

    builder
        .setup(move |app| {
            let app_handle = app.handle().clone();
            let data_dir = app_data_dir_or_cwd(&app_handle);
            let settings = load_settings(&data_dir);
            let settings_arc = Arc::new(Mutex::new(settings.clone()));
            app.manage(AppSettingsState(settings_arc.clone()));

            let diagnostics = SharedDiagnostics::new(data_dir.clone());
            app.manage(diagnostics.clone());

            // Pre-create hidden overlay window once so drag show latency is minimal
            if let Err(err) = create_overlay_window_once(&app_handle) {
                diagnostics.record_error(&err);
            }

            // Build system tray ALWAYS using the app icon; log on failure rather than crashing
            let open_item = MenuItem::with_id(app, "open_app", "Open DropPDF", true, None::<&str>)?;
            let ring_toggle_item = CheckMenuItem::with_id(
                app,
                "toggle_ring",
                "Ring Active",
                true,
                settings.enabled,
                None::<&str>,
            )?;
            let pause_1h_item = CheckMenuItem::with_id(
                app,
                "pause_1h",
                "Pause ring for 1 hour",
                true,
                false,
                None::<&str>,
            )?;
            let settings_item = MenuItem::with_id(app, "open_settings", "Settings", true, None::<&str>)?;
            let hide_ring_item = MenuItem::with_id(app, "hide_ring", "Hide ring", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

            let tray_menu = Menu::with_items(
                app,
                &[
                    &open_item,
                    &ring_toggle_item,
                    &pause_1h_item,
                    &settings_item,
                    &hide_ring_item,
                    &sep,
                    &quit_item,
                ],
            )?;

            app.manage(TrayMenuHandles {
                ring_toggle: ring_toggle_item.clone(),
                pause_1h: pause_1h_item.clone(),
            });
            sync_tray_items(&app_handle, &settings);

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&tray_menu)
                .tooltip("DropPDF — 100% Offline Drag Ring")
                .on_menu_event(|app, event| {
                    let settings_state = app.state::<AppSettingsState>();
                    let data_dir = app_data_dir_or_cwd(app);
                    match event.id.as_ref() {
                        "open_app" => show_main_window_with_request(app, None, Vec::new(), false, None),
                        "open_settings" => show_main_window_with_request(app, None, Vec::new(), true, None),
                        "hide_ring" => hide_ring(app, RingHideReason::TrayHide),
                        "toggle_ring" => {
                            if let Ok(mut guard) = settings_state.0.lock() {
                                guard.enabled = !guard.enabled;
                                if guard.enabled {
                                    guard.paused_until = None;
                                }
                                let _ = save_settings(&data_dir, &guard);
                                sync_tray_items(app, &guard);
                                let _ = app.emit("droppdf://ring-settings-changed", &*guard);
                            }
                        }
                        "pause_1h" => {
                            if let Ok(mut guard) = settings_state.0.lock() {
                                let now_ms = std::time::SystemTime::now()
                                    .duration_since(std::time::UNIX_EPOCH)
                                    .map(|d| d.as_millis() as u64)
                                    .unwrap_or(0);
                                let currently_paused = guard.paused_until.map(|u| u > now_ms).unwrap_or(false);
                                guard.paused_until = if currently_paused {
                                    None
                                } else {
                                    Some(now_ms + 3_600_000)
                                };
                                let _ = save_settings(&data_dir, &guard);
                                sync_tray_items(app, &guard);
                                let _ = app.emit("droppdf://ring-settings-changed", &*guard);
                            }
                        }
                        "quit" => app.exit(0),
                        _ => {}
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            } else {
                diagnostics.record_error("Default window icon missing when creating tray icon.");
            }

            match tray_builder.build(app) {
                Ok(_tray) => diagnostics.set_tray_created(true, None),
                Err(err) => {
                    let msg = format!("Failed creating system tray icon: {err}");
                    eprintln!("{msg}");
                    diagnostics.set_tray_created(false, Some(msg));
                }
            }

            // Keep main window in taskbar/dock always, hide ring on close, and forward native drag-and-drop
            if let Some(main_win) = app.get_webview_window("main") {
                let _ = main_win.set_skip_taskbar(false);
                let app_for_events = app_handle.clone();
                let win_for_events = main_win.clone();
                main_win.on_window_event(move |event| match event {
                    WindowEvent::CloseRequested { api, .. } => {
                        hide_ring(&app_for_events, RingHideReason::Escape);
                        let run_in_bg = app_for_events
                            .state::<AppSettingsState>()
                            .0
                            .lock()
                            .map(|g| g.run_in_background)
                            .unwrap_or(true);
                        if run_in_bg {
                            api.prevent_close();
                            let _ = win_for_events.set_skip_taskbar(false);
                            let _ = win_for_events.hide();
                        }
                    }
                    WindowEvent::Focused(true) => {
                        let _ = win_for_events.set_skip_taskbar(false);
                    }
                    WindowEvent::DragDrop(drop_event) => {
                        let scale = win_for_events.scale_factor().unwrap_or(1.0);
                        let safe_scale = if scale.is_finite() && scale > 0.0 {
                            scale
                        } else {
                            1.0
                        };
                        let payload = match drop_event {
                            DragDropEvent::Enter { paths, position } => MainDragEventPayload {
                                kind: "enter".to_string(),
                                paths: paths.iter().map(|p| normalize_dropped_path(p)).collect(),
                                x: position.x / safe_scale,
                                y: position.y / safe_scale,
                            },
                            DragDropEvent::Over { position } => MainDragEventPayload {
                                kind: "over".to_string(),
                                paths: Vec::new(),
                                x: position.x / safe_scale,
                                y: position.y / safe_scale,
                            },
                            DragDropEvent::Drop { paths, position } => MainDragEventPayload {
                                kind: "drop".to_string(),
                                paths: paths.iter().map(|p| normalize_dropped_path(p)).collect(),
                                x: position.x / safe_scale,
                                y: position.y / safe_scale,
                            },
                            DragDropEvent::Leave => MainDragEventPayload {
                                kind: "leave".to_string(),
                                paths: Vec::new(),
                                x: 0.0,
                                y: 0.0,
                            },
                            _ => return,
                        };
                        let _ = win_for_events.emit("droppdf://main-drag-event", payload);
                    }
                    _ => {}
                });
            }

            // Register global shortcut (default Ctrl+Shift+D)
            if let Err(err) = register_active_hotkey(&app_handle, &settings.hotkey) {
                diagnostics.record_error(&err);
            }

            // Start OS drag watcher (Windows WH_MOUSE_LL / Linux session diagnostics)
            #[cfg(target_os = "windows")]
            os::windows_drag_watcher::start_watcher(
                app_handle.clone(),
                settings_arc.clone(),
                diagnostics.clone(),
            );
            #[cfg(target_os = "linux")]
            os::linux_drag_watcher::init_linux_drag_diagnostics(&diagnostics);

            // Handle initial startup visibility & file launch args
            handle_incoming_launch_args(&app_handle, parsed_initial.clone());

            // First-run prompt once: only when main window is opened interactively (never pop up while hidden in --tray mode)
            if !settings.first_run_autostart_prompted && !parsed_initial.tray_only {
                let app_prompt = app_handle.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(650));
                    let accepted = app_prompt
                        .dialog()
                        .message("Needed so the drag ring is always ready.")
                        .title("Start DropPDF with Windows?")
                        .kind(MessageDialogKind::Info)
                        .buttons(MessageDialogButtons::OkCancelCustom(
                            "Yes, start with Windows".to_string(),
                            "No thanks".to_string(),
                        ))
                        .blocking_show();

                    let applied = set_autostart_enabled_impl(&app_prompt, accepted).unwrap_or(false);

                    if let Ok(mut guard) = app_prompt.state::<AppSettingsState>().0.lock() {
                        guard.start_with_windows = applied;
                        guard.first_run_autostart_prompted = true;
                        let data_dir = app_data_dir_or_cwd(&app_prompt);
                        let _ = save_settings(&data_dir, &guard);
                        let _ = app_prompt.emit("droppdf://ring-settings-changed", &*guard);
                    }
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            platform_get_launch_files,
            platform_get_launch_request,
            platform_read_file_path,
            platform_save_file,
            platform_save_output_beside,
            platform_set_taskbar_progress,
            platform_request_attention,
            platform_notify,
            platform_open_external_url,
            platform_open_file_path,
            platform_show_in_folder,
            platform_delete_file_undo,
            platform_pick_output_folder,
            platform_toggle_context_menu,
            platform_convert_office_to_pdf,
            platform_is_store_build,
            platform_sidecar_status,
            platform_get_ring_settings,
            platform_save_ring_settings,
            platform_get_ring_diagnostics,
            platform_write_diagnostics_log,
            platform_test_ring_now,
            platform_set_autostart,
            platform_is_autostart_enabled,
            platform_update_global_hotkey,
            platform_open_main_window,
            platform_hide_overlay_window,
            platform_file_exists,
            platform_set_overlay_focusable,
            platform_set_overlay_dropping,
            platform_set_overlay_state,
            platform_set_overlay_popup_size,
            platform_start_overlay_drag,
            platform_minimize_overlay,
            platform_restore_overlay,
            platform_record_popover_activity,
            platform_record_open_in_app,
            platform_record_ring_highlight,
            platform_record_ring_drop_result,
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
        .build(tauri::generate_context!())
        .expect("error while building DropPDF desktop application")
        .run(|app_handle, event| {
            if matches!(event, RunEvent::Exit | RunEvent::ExitRequested { .. }) {
                hide_ring(app_handle, RingHideReason::Escape);
            }
        });
}
