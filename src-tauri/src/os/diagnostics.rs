//! Thread-safe diagnostics state and app_data_dir log file writer.

use serde::{Deserialize, Serialize};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LastDragInfo {
    pub timestamp_ms: u64,
    pub window_class: String,
    pub file_count: usize,
    pub detected_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticsSnapshot {
    pub watcher_running: bool,
    pub mouse_hook_installed: bool,
    pub tray_icon_created: bool,
    pub autostart_enabled: bool,
    pub platform: String,
    pub platform_note: Option<String>,
    pub last_drag: Option<LastDragInfo>,
    pub last_hide_reason: Option<String>,
    pub input_device_note: String,
    pub last_error: Option<String>,
    pub app_version: String,
    pub log_file_path: Option<String>,
}

impl Default for DiagnosticsSnapshot {
    fn default() -> Self {
        Self {
            watcher_running: false,
            mouse_hook_installed: false,
            tray_icon_created: false,
            autostart_enabled: false,
            platform: std::env::consts::OS.to_string(),
            platform_note: None,
            last_drag: None,
            last_hide_reason: None,
            input_device_note:
                "Automatic ring detection starts from mouse input. Touch and pen do not start it; touchpad closing uses button polling and native drag events.".to_string(),
            last_error: None,
            app_version: env!("CARGO_PKG_VERSION").to_string(),
            log_file_path: None,
        }
    }
}

#[derive(Clone)]
pub struct SharedDiagnostics {
    inner: Arc<Mutex<DiagnosticsSnapshot>>,
    log_path: PathBuf,
}

impl SharedDiagnostics {
    pub fn new(app_data_dir: PathBuf) -> Self {
        let log_path = app_data_dir.join("droppdf-diagnostics.log");
        let mut snap = DiagnosticsSnapshot::default();
        snap.log_file_path = Some(log_path.to_string_lossy().to_string());
        Self {
            inner: Arc::new(Mutex::new(snap)),
            log_path,
        }
    }

    pub fn snapshot(&self, autostart_enabled: bool) -> DiagnosticsSnapshot {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        guard.autostart_enabled = autostart_enabled;
        guard.clone()
    }

    pub fn set_tray_created(&self, created: bool, err: Option<String>) {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        guard.tray_icon_created = created;
        if let Some(e) = err {
            guard.last_error = Some(e.clone());
            drop(guard);
            self.append_log(&format!("TRAY_ERROR: {e}"));
        } else {
            drop(guard);
            self.append_log("TRAY_CREATED: ok");
        }
    }

    pub fn set_watcher_status(
        &self,
        running: bool,
        hook_installed: bool,
        platform: &str,
        note: Option<String>,
        err: Option<String>,
    ) {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        guard.watcher_running = running;
        guard.mouse_hook_installed = hook_installed;
        guard.platform = platform.to_string();
        guard.platform_note = note.clone();
        if let Some(e) = err.clone() {
            guard.last_error = Some(e);
        }
        drop(guard);
        self.append_log(&format!(
            "WATCHER_STATUS: platform={platform} running={running} hook={hook_installed} note={note:?} err={err:?}"
        ));
    }

    pub fn record_drag(&self, window_class: &str, file_count: usize, detected_type: &str) {
        let ts = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        guard.last_drag = Some(LastDragInfo {
            timestamp_ms: ts,
            window_class: window_class.to_string(),
            file_count,
            detected_type: detected_type.to_string(),
        });
        drop(guard);
        self.append_log(&format!(
            "DRAG_DETECTED: ts={ts} class={window_class} count={file_count} type={detected_type}"
        ));
    }

    pub fn record_error(&self, msg: &str) {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        guard.last_error = Some(msg.to_string());
        drop(guard);
        self.append_log(&format!("ERROR: {msg}"));
    }

    pub fn record_hide(&self, reason: &str) {
        let mut guard = self.inner.lock().unwrap_or_else(|e| e.into_inner());
        guard.last_hide_reason = Some(reason.to_string());
        drop(guard);
        self.append_log(&format!("RING_HIDDEN: reason={reason}"));
    }

    pub fn write_full_snapshot_to_log(&self, autostart_enabled: bool) -> Result<String, String> {
        let snap = self.snapshot(autostart_enabled);
        let line = serde_json::to_string_pretty(&snap).unwrap_or_default();
        self.append_log(&format!("SNAPSHOT:\n{line}"));
        Ok(self.log_path.to_string_lossy().to_string())
    }

    fn append_log(&self, message: &str) {
        if let Some(parent) = self.log_path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Ok(mut file) = OpenOptions::new()
            .create(true)
            .append(true)
            .open(&self.log_path)
        {
            let ts = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            let _ = writeln!(file, "[{ts}] {message}");
        }
    }
}
