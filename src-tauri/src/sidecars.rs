use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Copy)]
pub enum SidecarKind {
    Qpdf,
    PyMuPdf,
    Tesseract,
    LibreOffice,
    Rembg,
}

impl SidecarKind {
    pub fn binary_names(self) -> &'static [&'static str] {
        match self {
            SidecarKind::Qpdf => &["qpdf"],
            SidecarKind::PyMuPdf => &["mutool", "python3", "python"],
            SidecarKind::Tesseract => &["tesseract"],
            SidecarKind::LibreOffice => &["soffice", "libreoffice"],
            SidecarKind::Rembg => &["rembg"],
        }
    }

    pub fn key(self) -> &'static str {
        match self {
            SidecarKind::Qpdf => "qpdf",
            SidecarKind::PyMuPdf => "pymupdf",
            SidecarKind::Tesseract => "tesseract",
            SidecarKind::LibreOffice => "libreoffice",
            SidecarKind::Rembg => "rembg",
        }
    }
}

pub fn app_sidecar_dir(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join("sidecars")
}

/// Checks bundled sidecar directory first, then falls back to system PATH.
/// Heavy packs (LibreOffice, Tesseract traineddata, rembg ONNX models) can be
/// downloaded on first use into `app_data_dir/sidecars` so installers stay compact.
pub fn resolve_sidecar(kind: SidecarKind, app_data_dir: &Path) -> Option<PathBuf> {
    let local_dir = app_sidecar_dir(app_data_dir);
    for bin in kind.binary_names() {
        #[cfg(windows)]
        let candidate = local_dir.join(format!("{bin}.exe"));
        #[cfg(not(windows))]
        let candidate = local_dir.join(bin);

        if candidate.exists() {
            return Some(candidate);
        }

        if let Ok(status) = Command::new(bin).arg("--version").output() {
            if status.status.success() {
                return Some(PathBuf::from(bin));
            }
        }
    }
    None
}

pub fn sidecar_availability_map(app_data_dir: &Path) -> HashMap<String, bool> {
    let kinds = [
        SidecarKind::Qpdf,
        SidecarKind::PyMuPdf,
        SidecarKind::Tesseract,
        SidecarKind::LibreOffice,
        SidecarKind::Rembg,
    ];
    let mut map = HashMap::new();
    for k in kinds {
        map.insert(k.key().to_string(), resolve_sidecar(k, app_data_dir).is_some());
    }
    map
}
