use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeOfficeConvertOptions {
    pub fit_to_page_width: Option<bool>,
    pub orientation: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeOfficeConvertResponse {
    /// "converted" | "unavailable" | "failed"
    pub status: String,
    /// "microsoft-office" | "libreoffice" | None
    pub engine_used: Option<String>,
    pub detail: Option<String>,
    pub pdf_bytes: Option<Vec<u8>>,
    pub is_store_build: bool,
}

pub fn is_store_msix_build() -> bool {
    cfg!(all(target_os = "windows", feature = "store-msix"))
}

#[cfg(all(target_os = "windows", feature = "store-msix"))]
pub fn convert_office_to_pdf_native(
    _app_data_dir: PathBuf,
    _file_name: &str,
    _bytes: &[u8],
    _options: &NativeOfficeConvertOptions,
) -> NativeOfficeConvertResponse {
    // Microsoft Store MSIX packages run with VFS %LOCALAPPDATA%\Temp redirection and
    // AppContainer/packaged process isolation that prevents reliable/certifiable COM
    // automation or spawning unpackaged external Office/LibreOffice binaries.
    NativeOfficeConvertResponse {
        status: "unavailable".to_string(),
        engine_used: None,
        detail: Some("msix-store-sandbox".to_string()),
        pdf_bytes: None,
        is_store_build: true,
    }
}

#[cfg(not(all(target_os = "windows", feature = "store-msix")))]
mod native_impl {
    use super::{NativeOfficeConvertOptions, NativeOfficeConvertResponse};
    use crate::sidecars::{resolve_sidecar, SidecarKind};
    use std::fs;
    use std::io::{BufRead, BufReader};
    use std::path::{Path, PathBuf};
    use std::process::{Child, Command, Stdio};
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::sync::{Arc, Mutex};
    use std::time::{Duration, Instant};

    #[cfg(target_os = "windows")]
    use std::os::windows::process::CommandExt;

    #[cfg(target_os = "windows")]
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    const CONVERT_TIMEOUT: Duration = Duration::from_secs(75);
    static TEMP_COUNTER: AtomicU64 = AtomicU64::new(1);

    struct TempWorkDir {
        path: PathBuf,
    }

    impl TempWorkDir {
        fn create() -> Result<Self, String> {
            let seq = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
            let dir = std::env::temp_dir().join(format!(
                "droppdf-office-{}-{seq}",
                std::process::id()
            ));
            fs::create_dir_all(&dir).map_err(|e| format!("Failed creating temp directory: {e}"))?;
            Ok(Self { path: dir })
        }
    }

    impl Drop for TempWorkDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.path);
        }
    }

    #[derive(Debug, Clone, Copy, PartialEq, Eq)]
    enum OfficeExtKind {
        PowerPoint,
        Excel,
        Word,
    }

    fn classify_office_extension(file_name: &str) -> Option<(&'static str, OfficeExtKind)> {
        let ext = Path::new(file_name)
            .extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_ascii_lowercase())?;
        match ext.as_str() {
            "pptx" => Some(("pptx", OfficeExtKind::PowerPoint)),
            "ppt" => Some(("ppt", OfficeExtKind::PowerPoint)),
            "xlsx" => Some(("xlsx", OfficeExtKind::Excel)),
            "xls" => Some(("xls", OfficeExtKind::Excel)),
            "csv" => Some(("csv", OfficeExtKind::Excel)),
            "docx" => Some(("docx", OfficeExtKind::Word)),
            "doc" => Some(("doc", OfficeExtKind::Word)),
            _ => None,
        }
    }

    fn is_valid_pdf(bytes: &[u8]) -> bool {
        if bytes.len() < 16 {
            return false;
        }
        let head = &bytes[..bytes.len().min(1024)];
        head.windows(5).any(|w| w == b"%PDF-")
    }

    fn wait_child_with_timeout(child: &mut Child, timeout: Duration) -> Result<bool, String> {
        let start = Instant::now();
        loop {
            match child.try_wait() {
                Ok(Some(status)) => return Ok(status.success()),
                Ok(None) => {
                    if start.elapsed() >= timeout {
                        let _ = child.kill();
                        let _ = child.wait();
                        return Err("Conversion timed out".to_string());
                    }
                    std::thread::sleep(Duration::from_millis(100));
                }
                Err(e) => {
                    let _ = child.kill();
                    let _ = child.wait();
                    return Err(format!("Failed polling child process: {e}"));
                }
            }
        }
    }

    fn to_file_url(path: &Path) -> String {
        let raw = path.to_string_lossy().replace('\\', "/");
        let mut encoded = String::with_capacity(raw.len() + 16);
        for b in raw.bytes() {
            match b {
                b'A'..=b'Z'
                | b'a'..=b'z'
                | b'0'..=b'9'
                | b'-'
                | b'_'
                | b'.'
                | b'~'
                | b'/'
                | b':' => encoded.push(b as char),
                _ => {
                    encoded.push('%');
                    encoded.push_str(&format!("{b:02X}"));
                }
            }
        }
        if encoded.starts_with('/') {
            format!("file://{encoded}")
        } else {
            format!("file:///{encoded}")
        }
    }

    fn find_executable_in_path(names: &[&str]) -> Option<PathBuf> {
        let path_var = std::env::var_os("PATH")?;
        for dir in std::env::split_paths(&path_var) {
            for name in names {
                let candidate = dir.join(name);
                if candidate.is_file() {
                    return Some(candidate);
                }
            }
        }
        None
    }

    fn find_libreoffice_binary(app_data_dir: &Path) -> Option<PathBuf> {
        let resolved = resolve_sidecar(SidecarKind::LibreOffice, app_data_dir);
        if resolved.installed {
            if let Some(p) = resolved.path {
                let path = PathBuf::from(&p);
                if path.is_file() {
                    return Some(path);
                }
            }
        }

        #[cfg(target_os = "windows")]
        {
            let candidates = [
                r"C:\Program Files\LibreOffice\program\soffice.exe",
                r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
            ];
            for item in candidates {
                let path = PathBuf::from(item);
                if path.is_file() {
                    return Some(path);
                }
            }
            if let Some(found) = find_executable_in_path(&["soffice.exe", "soffice.com", "libreoffice.exe"]) {
                return Some(found);
            }
        }

        #[cfg(target_os = "linux")]
        {
            let candidates = [
                "/usr/bin/soffice",
                "/usr/bin/libreoffice",
                "/usr/local/bin/soffice",
                "/usr/local/bin/libreoffice",
                "/snap/bin/libreoffice",
            ];
            for item in candidates {
                let path = PathBuf::from(item);
                if path.is_file() {
                    return Some(path);
                }
            }
            if let Some(found) = find_executable_in_path(&["soffice", "libreoffice"]) {
                return Some(found);
            }
        }

        None
    }

    fn write_libreoffice_safe_profile(profile_dir: &Path) -> Result<(), String> {
        let user_dir = profile_dir.join("user");
        fs::create_dir_all(&user_dir)
            .map_err(|e| format!("Failed creating LibreOffice temp profile: {e}"))?;
        let xcu = r#"<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <item oor:path="/org.openoffice.Office.Common/Security/Scripting">
    <prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop>
    <prop oor:name="DisableMacrosExecution" oor:op="fuse"><value>true</value></prop>
  </item>
  <item oor:path="/org.openoffice.Office.Calc/Input/Links">
    <prop oor:name="UpdateLinksMode" oor:op="fuse"><value>0</value></prop>
  </item>
  <item oor:path="/org.openoffice.Office.Writer/Content/Update">
    <prop oor:name="Link" oor:op="fuse"><value>0</value></prop>
  </item>
</oor:items>
"#;
        fs::write(user_dir.join("registrymodifications.xcu"), xcu)
            .map_err(|e| format!("Failed writing LibreOffice security profile: {e}"))
    }

    fn convert_with_libreoffice(
        binary: &Path,
        work_dir: &Path,
        input_path: &Path,
        out_dir: &Path,
    ) -> Result<Vec<u8>, String> {
        let profile_dir = work_dir.join("lo_profile");
        write_libreoffice_safe_profile(&profile_dir)?;
        let user_install_arg = format!("-env:UserInstallation={}", to_file_url(&profile_dir));

        let mut cmd = Command::new(binary);
        cmd.args([
            "--headless",
            "--invisible",
            "--nologo",
            "--nofirststartwizard",
            "--norestore",
            "--nodefault",
            &user_install_arg,
            "--convert-to",
            "pdf",
            "--outdir",
        ])
        .arg(out_dir)
        .arg(input_path)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

        #[cfg(target_os = "windows")]
        cmd.creation_flags(CREATE_NO_WINDOW);

        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Failed launching LibreOffice: {e}"))?;

        let ok = wait_child_with_timeout(&mut child, CONVERT_TIMEOUT)?;
        if !ok {
            return Err("LibreOffice exited with non-zero status".to_string());
        }

        let stem = input_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("input");
        let expected_pdf = out_dir.join(format!("{stem}.pdf"));
        let bytes = fs::read(&expected_pdf)
            .map_err(|e| format!("LibreOffice output PDF missing: {e}"))?;
        if !is_valid_pdf(&bytes) {
            return Err("LibreOffice output was not a valid PDF".to_string());
        }
        Ok(bytes)
    }

    #[cfg(target_os = "windows")]
    fn convert_with_microsoft_office(
        input_path: &Path,
        out_dir: &Path,
        kind: OfficeExtKind,
        options: &NativeOfficeConvertOptions,
    ) -> Result<Vec<u8>, String> {
        let out_pdf = out_dir.join("input.pdf");
        let kind_str = match kind {
            OfficeExtKind::PowerPoint => "ppt",
            OfficeExtKind::Excel => "excel",
            OfficeExtKind::Word => "word",
        };
        let fit_wide_str = if options.fit_to_page_width.unwrap_or(true) {
            "1"
        } else {
            "0"
        };
        let orient_str = options.orientation.as_deref().unwrap_or("auto");

        // All parameters are passed via environment variables to avoid shell/PS injection.
        let ps_script = r#"
$ErrorActionPreference = 'Stop'
$inPath = $env:DROPPDF_IN_PATH
$outPath = $env:DROPPDF_OUT_PATH
$kind = $env:DROPPDF_KIND
$fitWide = ($env:DROPPDF_FIT_WIDE -eq '1')
$orient = $env:DROPPDF_ORIENTATION

function Release-Com($obj) {
  if ($null -ne $obj) {
    try { [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($obj) } catch {}
  }
}

$app = $null
$doc = $null
$spawnedPid = $null

try {
  if ($kind -eq 'ppt') {
    $before = @(Get-Process -Name POWERPNT -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
    $app = New-Object -ComObject PowerPoint.Application
    $after = @(Get-Process -Name POWERPNT -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
    $diff = @($after | Where-Object { $before -notcontains $_ })
    if ($diff.Count -gt 0) {
      $spawnedPid = [int]$diff[0]
      Write-Output ("SPAWNED_PID=" + $spawnedPid)
      [Console]::Out.Flush()
    }
    try { $app.AutomationSecurity = 3 } catch {}
    try { $app.DisplayAlerts = 1 } catch {}
    $doc = $app.Presentations.Open($inPath, -1, 0, 0)
    $doc.SaveAs($outPath, 32)
    $doc.Close()
  } elseif ($kind -eq 'excel') {
    $before = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
    $app = New-Object -ComObject Excel.Application
    $after = @(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
    $diff = @($after | Where-Object { $before -notcontains $_ })
    if ($diff.Count -gt 0) {
      $spawnedPid = [int]$diff[0]
      Write-Output ("SPAWNED_PID=" + $spawnedPid)
      [Console]::Out.Flush()
    }
    $app.Visible = $false
    $app.DisplayAlerts = $false
    $app.ScreenUpdating = $false
    $app.EnableEvents = $false
    try { $app.AskToUpdateLinks = $false } catch {}
    try { $app.AutomationSecurity = 3 } catch {}
    $doc = $app.Workbooks.Open($inPath, 0, $true)
    foreach ($ws in $doc.Worksheets) {
      try {
        if ($orient -eq 'landscape') { $ws.PageSetup.Orientation = 2 }
        elseif ($orient -eq 'portrait') { $ws.PageSetup.Orientation = 1 }
        if ($fitWide) {
          $ws.PageSetup.Zoom = $false
          $ws.PageSetup.FitToPagesWide = 1
          $ws.PageSetup.FitToPagesTall = $false
        }
      } catch {}
    }
    $doc.ExportAsFixedFormat(0, $outPath)
    $doc.Close($false)
  } else {
    $before = @(Get-Process -Name WINWORD -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
    $app = New-Object -ComObject Word.Application
    $after = @(Get-Process -Name WINWORD -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
    $diff = @($after | Where-Object { $before -notcontains $_ })
    if ($diff.Count -gt 0) {
      $spawnedPid = [int]$diff[0]
      Write-Output ("SPAWNED_PID=" + $spawnedPid)
      [Console]::Out.Flush()
    }
    $app.Visible = $false
    $app.DisplayAlerts = 0
    try { $app.AutomationSecurity = 3 } catch {}
    $doc = $app.Documents.Open($inPath, $false, $true, $false)
    $doc.ExportAsFixedFormat($outPath, 17)
    $doc.Close(0)
  }
} finally {
  Release-Com $doc
  if ($null -ne $app) {
    $shouldQuit = $false
    if ($null -ne $spawnedPid) {
      if ($kind -eq 'excel') { $shouldQuit = $true }
      elseif ($kind -eq 'ppt') {
        try { if ($app.Presentations.Count -eq 0) { $shouldQuit = $true } } catch { $shouldQuit = $true }
      } else {
        try { if ($app.Documents.Count -eq 0) { $shouldQuit = $true } } catch { $shouldQuit = $true }
      }
    }
    if ($shouldQuit) {
      try { $app.Quit() } catch {}
    }
    Release-Com $app
  }
}
"#;

        let mut cmd = Command::new("powershell.exe");
        cmd.args([
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-Command",
            ps_script,
        ])
        .env("DROPPDF_IN_PATH", input_path)
        .env("DROPPDF_OUT_PATH", &out_pdf)
        .env("DROPPDF_KIND", kind_str)
        .env("DROPPDF_FIT_WIDE", fit_wide_str)
        .env("DROPPDF_ORIENTATION", orient_str)
        .creation_flags(CREATE_NO_WINDOW)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Failed starting PowerShell Office bridge: {e}"))?;

        let spawned_pid: Arc<Mutex<Option<u32>>> = Arc::new(Mutex::new(None));
        let pid_reader_ref = Arc::clone(&spawned_pid);
        let stdout_handle = child.stdout.take().map(|stdout| {
            std::thread::spawn(move || {
                let reader = BufReader::new(stdout);
                for line in reader.lines().map_while(Result::ok) {
                    if let Some(raw_pid) = line.trim().strip_prefix("SPAWNED_PID=") {
                        if let Ok(pid) = raw_pid.parse::<u32>() {
                            if let Ok(mut guard) = pid_reader_ref.lock() {
                                *guard = Some(pid);
                            }
                        }
                    }
                }
            })
        });

        let stderr_handle = child.stderr.take().map(|stderr| {
            std::thread::spawn(move || {
                let reader = BufReader::new(stderr);
                let mut collected = String::new();
                for line in reader.lines().map_while(Result::ok) {
                    if collected.len() < 1024 {
                        collected.push_str(&line);
                        collected.push(' ');
                    }
                }
                collected
            })
        });

        let wait_res = wait_child_with_timeout(&mut child, CONVERT_TIMEOUT);
        if let Some(handle) = stdout_handle {
            let _ = handle.join();
        }
        let stderr_text = stderr_handle
            .and_then(|h| h.join().ok())
            .unwrap_or_default();

        match wait_res {
            Ok(true) => {}
            Ok(false) => {
                return Err(format!("Microsoft Office COM export failed: {}", stderr_text.trim()));
            }
            Err(timeout_err) => {
                // Terminate ONLY the Office process instance spawned by DropPDF, if tracked.
                if let Ok(guard) = spawned_pid.lock() {
                    if let Some(pid) = *guard {
                        let _ = Command::new("taskkill")
                            .args(["/PID", &pid.to_string(), "/T", "/F"])
                            .creation_flags(CREATE_NO_WINDOW)
                            .stdin(Stdio::null())
                            .stdout(Stdio::null())
                            .stderr(Stdio::null())
                            .status();
                    }
                }
                return Err(timeout_err);
            }
        }

        let bytes = fs::read(&out_pdf)
            .map_err(|e| format!("Microsoft Office output PDF missing: {e}"))?;
        if !is_valid_pdf(&bytes) {
            return Err("Microsoft Office output was not a valid PDF".to_string());
        }
        Ok(bytes)
    }

    pub fn convert_office_to_pdf_native(
        app_data_dir: PathBuf,
        file_name: &str,
        bytes: &[u8],
        options: &NativeOfficeConvertOptions,
    ) -> NativeOfficeConvertResponse {
        let Some((ext, _kind)) = classify_office_extension(file_name) else {
            return NativeOfficeConvertResponse {
                status: "unavailable".to_string(),
                engine_used: None,
                detail: Some("unsupported-extension".to_string()),
                pdf_bytes: None,
                is_store_build: false,
            };
        };

        let work_dir = match TempWorkDir::create() {
            Ok(d) => d,
            Err(err) => {
                return NativeOfficeConvertResponse {
                    status: "failed".to_string(),
                    engine_used: None,
                    detail: Some(err),
                    pdf_bytes: None,
                    is_store_build: false,
                };
            }
        };

        let input_path = work_dir.path.join(format!("input.{ext}"));
        let out_dir = work_dir.path.join("out");
        if let Err(err) = fs::create_dir_all(&out_dir) {
            return NativeOfficeConvertResponse {
                status: "failed".to_string(),
                engine_used: None,
                detail: Some(format!("Failed creating temp out dir: {err}")),
                pdf_bytes: None,
                is_store_build: false,
            };
        }
        if let Err(err) = fs::write(&input_path, bytes) {
            return NativeOfficeConvertResponse {
                status: "failed".to_string(),
                engine_used: None,
                detail: Some(format!("Failed staging temp Office file: {err}")),
                pdf_bytes: None,
                is_store_build: false,
            };
        }

        #[cfg(target_os = "windows")]
        let mut attempt_errors: Vec<String> = Vec::new();
        #[cfg(not(target_os = "windows"))]
        let mut attempt_errors: Vec<String> = Vec::new();

        #[cfg(target_os = "windows")]
        {
            match convert_with_microsoft_office(&input_path, &out_dir, _kind, options) {
                Ok(pdf_bytes) => {
                    return NativeOfficeConvertResponse {
                        status: "converted".to_string(),
                        engine_used: Some("microsoft-office".to_string()),
                        detail: Some("Converted locally with Microsoft Office".to_string()),
                        pdf_bytes: Some(pdf_bytes),
                        is_store_build: false,
                    };
                }
                Err(err) => {
                    attempt_errors.push(err);
                }
            }
        }
        #[cfg(not(target_os = "windows"))]
        let _ = options;

        if let Some(lo_bin) = find_libreoffice_binary(&app_data_dir) {
            match convert_with_libreoffice(&lo_bin, &work_dir.path, &input_path, &out_dir) {
                Ok(pdf_bytes) => {
                    return NativeOfficeConvertResponse {
                        status: "converted".to_string(),
                        engine_used: Some("libreoffice".to_string()),
                        detail: Some("Converted locally with LibreOffice".to_string()),
                        pdf_bytes: Some(pdf_bytes),
                        is_store_build: false,
                    };
                }
                Err(err) => {
                    attempt_errors.push(err);
                }
            }
            return NativeOfficeConvertResponse {
                status: "failed".to_string(),
                engine_used: None,
                detail: Some(attempt_errors.join(" | ")),
                pdf_bytes: None,
                is_store_build: false,
            };
        }

        NativeOfficeConvertResponse {
            status: if attempt_errors.is_empty() {
                "unavailable".to_string()
            } else {
                "failed".to_string()
            },
            engine_used: None,
            detail: if attempt_errors.is_empty() {
                Some("No Microsoft Office or LibreOffice installation found".to_string())
            } else {
                Some(attempt_errors.join(" | "))
            },
            pdf_bytes: None,
            is_store_build: false,
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn test_classify_office_extensions_and_pdf_check() {
            assert_eq!(
                classify_office_extension("slides.pptx"),
                Some(("pptx", OfficeExtKind::PowerPoint))
            );
            assert_eq!(
                classify_office_extension("legacy.ppt"),
                Some(("ppt", OfficeExtKind::PowerPoint))
            );
            assert_eq!(
                classify_office_extension("sheet.xlsx"),
                Some(("xlsx", OfficeExtKind::Excel))
            );
            assert_eq!(
                classify_office_extension("table.csv"),
                Some(("csv", OfficeExtKind::Excel))
            );
            assert_eq!(classify_office_extension("notes.txt"), None);
            assert!(is_valid_pdf(b"%PDF-1.7\n1 0 obj\n<<>>\nendobj"));
            assert!(!is_valid_pdf(b"not a pdf"));
        }

        #[test]
        fn test_libreoffice_safe_profile_disables_macros_and_links() {
            let dir = TempWorkDir::create().expect("temp dir");
            write_libreoffice_safe_profile(&dir.path).expect("write profile");
            let xcu = fs::read_to_string(dir.path.join("user").join("registrymodifications.xcu"))
                .expect("read xcu");
            assert!(xcu.contains("DisableMacrosExecution"));
            assert!(xcu.contains("<value>true</value>"));
            assert!(xcu.contains("UpdateLinksMode"));
            assert!(xcu.contains("<value>0</value>"));
        }
    }
}

#[cfg(not(all(target_os = "windows", feature = "store-msix")))]
pub fn convert_office_to_pdf_native(
    app_data_dir: PathBuf,
    file_name: &str,
    bytes: &[u8],
    options: &NativeOfficeConvertOptions,
) -> NativeOfficeConvertResponse {
    native_impl::convert_office_to_pdf_native(app_data_dir, file_name, bytes, options)
}
