//! Windows Store (MSIX) specific integrations.
//! Compiled only when building on Windows with `--features store-msix`.

use windows::core::HSTRING;
use windows::ApplicationModel::{StartupTask, StartupTaskState};
use windows::Data::Xml::Dom::XmlDocument;
use windows::UI::Notifications::{ToastNotification, ToastNotificationManager};
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};

/// Must match `<uap5:StartupTask TaskId="..." />` in `src-tauri/msix/AppxManifest.xml.template`.
pub const STARTUP_TASK_ID: &str = "DropPDFStartup";

/// Ensures COM is initialized for WinRT calls made from spawned worker threads.
/// If the thread is already initialized (including STA), `CoInitializeEx` returns
/// `RPC_E_CHANGED_MODE` (`is_ok() == false`) and `Drop` will not uninitialize it.
struct ComGuard {
    should_uninit: bool,
}

impl ComGuard {
    fn init_mta() -> Self {
        let should_uninit = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED).is_ok() };
        Self { should_uninit }
    }
}

impl Drop for ComGuard {
    fn drop(&mut self) {
        if self.should_uninit {
            unsafe {
                CoUninitialize();
            }
        }
    }
}

fn escape_xml_text(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&apos;"),
            _ => out.push(ch),
        }
    }
    out
}

pub fn is_startup_task_enabled() -> bool {
    let _com = ComGuard::init_mta();
    let task_id = HSTRING::from(STARTUP_TASK_ID);
    let Ok(op) = StartupTask::GetAsync(&task_id) else {
        return false;
    };
    let Ok(task) = op.get() else {
        return false;
    };
    matches!(
        task.State(),
        Ok(StartupTaskState::Enabled) | Ok(StartupTaskState::EnabledByPolicy)
    )
}

pub fn set_startup_task_enabled(enabled: bool) -> Result<bool, String> {
    let _com = ComGuard::init_mta();
    let task_id = HSTRING::from(STARTUP_TASK_ID);
    let task = StartupTask::GetAsync(&task_id)
        .and_then(|op| op.get())
        .map_err(|e| format!("Failed retrieving StartupTask '{STARTUP_TASK_ID}': {e}"))?;

    if enabled {
        let state = task
            .RequestEnableAsync()
            .and_then(|op| op.get())
            .map_err(|e| format!("Failed enabling StartupTask '{STARTUP_TASK_ID}': {e}"))?;

        match state {
            StartupTaskState::Enabled | StartupTaskState::EnabledByPolicy => Ok(true),
            StartupTaskState::DisabledByUser => Err(
                "Startup is disabled in Windows Settings -> Apps -> Startup. Enable DropPDF there to start with Windows."
                    .to_string(),
            ),
            StartupTaskState::DisabledByPolicy => {
                Err("Startup is disabled by Windows group policy.".to_string())
            }
            _ => Ok(false),
        }
    } else {
        task.Disable()
            .map_err(|e| format!("Failed disabling StartupTask '{STARTUP_TASK_ID}': {e}"))?;
        Ok(false)
    }
}

pub fn show_packaged_toast(title: &str, body: &str) -> Result<(), String> {
    let _com = ComGuard::init_mta();
    let safe_title = escape_xml_text(title);
    let safe_body = escape_xml_text(body);
    let xml = format!(
        "<toast><visual><binding template=\"ToastGeneric\"><text>{safe_title}</text><text>{safe_body}</text></binding></visual></toast>"
    );

    let doc = XmlDocument::new().map_err(|e| format!("Failed creating toast XML document: {e}"))?;
    doc.LoadXml(&HSTRING::from(xml))
        .map_err(|e| format!("Failed loading toast XML: {e}"))?;

    let toast = ToastNotification::CreateToastNotification(&doc)
        .map_err(|e| format!("Failed creating toast notification: {e}"))?;

    // No AUMID argument: Windows automatically binds the toast to this MSIX package identity.
    let notifier = ToastNotificationManager::CreateToastNotifier()
        .map_err(|e| format!("Failed creating packaged toast notifier: {e}"))?;

    notifier
        .Show(&toast)
        .map_err(|e| format!("Failed displaying packaged toast notification: {e}"))
}
