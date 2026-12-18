//! Pure Rust drag-ring state machine and file classification logic.

use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FileGroup {
    Pdf,
    Image,
    Office,
    Other,
}

impl FileGroup {
    pub fn as_str(&self) -> &'static str {
        match self {
            FileGroup::Pdf => "pdf",
            FileGroup::Image => "image",
            FileGroup::Office => "office",
            FileGroup::Other => "other",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DragRingPhase {
    Idle,
    Dragging,
    RingVisible,
    Hidden,
}

#[derive(Debug, Clone)]
pub struct DragRingMachine {
    pub phase: DragRingPhase,
    pub start_x: i32,
    pub start_y: i32,
    pub cursor_x: i32,
    pub cursor_y: i32,
    pub paths: Vec<String>,
    pub file_group: Option<FileGroup>,
}

impl Default for DragRingMachine {
    fn default() -> Self {
        Self {
            phase: DragRingPhase::Idle,
            start_x: 0,
            start_y: 0,
            cursor_x: 0,
            cursor_y: 0,
            paths: Vec::new(),
            file_group: None,
        }
    }
}

impl DragRingMachine {
    pub fn on_mouse_down(&mut self, x: i32, y: i32) {
        self.phase = DragRingPhase::Dragging;
        self.start_x = x;
        self.start_y = y;
        self.cursor_x = x;
        self.cursor_y = y;
        self.paths.clear();
        self.file_group = None;
    }

    pub fn should_trigger_drag(&self, x: i32, y: i32) -> bool {
        if self.phase != DragRingPhase::Dragging {
            return false;
        }
        let dx = (x - self.start_x) as f64;
        let dy = (y - self.start_y) as f64;
        (dx * dx + dy * dy).sqrt() > 8.0
    }

    pub fn on_drag_confirmed(&mut self, x: i32, y: i32, paths: Vec<String>) -> Option<FileGroup> {
        let (group, valid_paths) = classify_selection(&paths)?;
        self.phase = DragRingPhase::RingVisible;
        self.cursor_x = x;
        self.cursor_y = y;
        self.paths = valid_paths;
        self.file_group = Some(group);
        Some(group)
    }

    pub fn on_drop_or_cancel(&mut self) {
        self.phase = DragRingPhase::Hidden;
        self.paths.clear();
        self.file_group = None;
    }

    pub fn reset(&mut self) {
        *self = Self::default();
    }
}

pub fn classify_extension(path_str: &str) -> FileGroup {
    let ext = Path::new(path_str)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();

    match ext.as_str() {
        "pdf" => FileGroup::Pdf,
        "jpg" | "jpeg" | "png" | "webp" | "heic" | "heif" | "bmp" => FileGroup::Image,
        "doc" | "docx" | "xls" | "xlsx" => FileGroup::Office,
        _ => FileGroup::Other,
    }
}

/// Filters selection paths to supported non-directory files (or classifies pure extensions).
/// Returns None if empty, folders-only, or unsupported ("Other") files only.
pub fn classify_selection(paths: &[String]) -> Option<(FileGroup, Vec<String>)> {
    let mut pdfs = Vec::new();
    let mut images = Vec::new();
    let mut office = Vec::new();

    for raw in paths {
        let p = Path::new(raw);
        if p.exists() && p.is_dir() {
            continue;
        }
        match classify_extension(raw) {
            FileGroup::Pdf => pdfs.push(raw.clone()),
            FileGroup::Image => images.push(raw.clone()),
            FileGroup::Office => office.push(raw.clone()),
            FileGroup::Other => {}
        }
    }

    if !pdfs.is_empty() {
        Some((FileGroup::Pdf, pdfs))
    } else if !images.is_empty() {
        Some((FileGroup::Image, images))
    } else if !office.is_empty() {
        Some((FileGroup::Office, office))
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_state_machine_idle_to_ring_visible_to_hidden() {
        let mut machine = DragRingMachine::default();
        assert_eq!(machine.phase, DragRingPhase::Idle);

        machine.on_mouse_down(100, 100);
        assert_eq!(machine.phase, DragRingPhase::Dragging);
        assert!(!machine.should_trigger_drag(104, 103));
        assert!(machine.should_trigger_drag(115, 102));

        let group = machine.on_drag_confirmed(115, 102, vec!["invoice.pdf".to_string()]);
        assert_eq!(group, Some(FileGroup::Pdf));
        assert_eq!(machine.phase, DragRingPhase::RingVisible);

        machine.on_drop_or_cancel();
        assert_eq!(machine.phase, DragRingPhase::Hidden);
        assert!(machine.paths.is_empty());
    }

    #[test]
    fn test_ignores_unsupported_extensions() {
        assert_eq!(
            classify_selection(&["notes.zip".to_string(), "archive.exe".to_string()]),
            None
        );
        let res = classify_selection(&["photo.heic".to_string(), "readme.md".to_string()]);
        assert_eq!(res.map(|(g, _)| g), Some(FileGroup::Image));
    }
}
