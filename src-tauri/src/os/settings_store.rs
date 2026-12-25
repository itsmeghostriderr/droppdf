//! Persistent JSON storage for desktop Ring settings inside app_data_dir.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopRingSettings {
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default = "default_trigger_mode")]
    pub trigger_mode: String,
    #[serde(default = "default_ring_size")]
    pub ring_size: String,
    #[serde(default = "default_true")]
    pub animations_enabled: bool,
    #[serde(default = "default_hotkey")]
    pub hotkey: String,
    #[serde(default = "default_true")]
    pub start_with_windows: bool,
    #[serde(default = "default_true")]
    pub run_in_background: bool,
    #[serde(default)]
    pub open_folder_after_done: bool,
    #[serde(default = "default_output_mode")]
    pub output_folder_mode: String,
    #[serde(default)]
    pub custom_output_folder: String,
    #[serde(default)]
    pub paused_until: Option<u64>,
    #[serde(default)]
    pub first_run_autostart_prompted: bool,
    #[serde(default = "default_tools_by_group")]
    pub tools_by_group: HashMap<String, Vec<String>>,
}

fn default_true() -> bool {
    true
}
fn default_trigger_mode() -> String {
    "automatic".to_string()
}
fn default_ring_size() -> String {
    "medium".to_string()
}
fn default_hotkey() -> String {
    "Ctrl+Shift+D".to_string()
}
fn default_output_mode() -> String {
    "next-to-original".to_string()
}

fn default_tools_by_group() -> HashMap<String, Vec<String>> {
    let mut map = HashMap::new();
    map.insert(
        "pdf".to_string(),
        vec![
            "merge",
            "split",
            "compress",
            "pdfToWord",
            "ocr",
            "protect",
            "rotate",
        ]
        .into_iter()
        .map(String::from)
        .collect(),
    );
    map.insert(
        "image".to_string(),
        vec![
            "imagesToPdf",
            "imageCompress",
            "imageResize",
            "imageConvert",
            "removeBackground",
        ]
        .into_iter()
        .map(String::from)
        .collect(),
    );
    map.insert(
        "office".to_string(),
        vec![
            "powerpointToPdf".to_string(),
            "excelToPdf".to_string(),
            "officeToPdf".to_string(),
        ],
    );
    map
}

impl Default for DesktopRingSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            trigger_mode: default_trigger_mode(),
            ring_size: default_ring_size(),
            animations_enabled: true,
            hotkey: default_hotkey(),
            start_with_windows: true,
            run_in_background: true,
            open_folder_after_done: false,
            output_folder_mode: default_output_mode(),
            custom_output_folder: String::new(),
            paused_until: None,
            first_run_autostart_prompted: false,
            tools_by_group: default_tools_by_group(),
        }
    }
}

impl DesktopRingSettings {
    pub fn is_ring_active_now(&self) -> bool {
        if !self.enabled {
            return false;
        }
        if let Some(until) = self.paused_until {
            let now_ms = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);
            if until > now_ms {
                return false;
            }
        }
        true
    }
}

pub fn settings_file_path(app_data_dir: &PathBuf) -> PathBuf {
    app_data_dir.join("ring-settings.json")
}

pub fn load_settings(app_data_dir: &PathBuf) -> DesktopRingSettings {
    let path = settings_file_path(app_data_dir);
    if let Ok(raw) = fs::read_to_string(&path) {
        if let Ok(parsed) = serde_json::from_str::<DesktopRingSettings>(&raw) {
            return parsed;
        }
    }
    DesktopRingSettings::default()
}

pub fn save_settings(app_data_dir: &PathBuf, settings: &DesktopRingSettings) -> Result<(), String> {
    fs::create_dir_all(app_data_dir).map_err(|e| format!("Failed creating app data dir: {e}"))?;
    let path = settings_file_path(app_data_dir);
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed serializing settings: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Failed saving settings: {e}"))?;
    Ok(())
}
