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

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RingHideReason {
    DropOnSegment,
    DropOutside,
    NativeDrop,
    PrimaryButtonUp,
    NativeLeave,
    NativeDragStalled,
    TouchpadIdle,
    Escape,
    SafetyTimeout,
    CursorAway,
    HotkeyToggle,
    TrayHide,
    FrontendClose,
}

impl RingHideReason {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::DropOnSegment => "drop-on-segment",
            Self::DropOutside => "drop-outside",
            Self::NativeDrop => "native-drop",
            Self::PrimaryButtonUp => "primary-button-up",
            Self::NativeLeave => "native-leave",
            Self::NativeDragStalled => "native-drag-stalled",
            Self::TouchpadIdle => "touchpad-idle",
            Self::Escape => "escape",
            Self::SafetyTimeout => "safety-timeout",
            Self::CursorAway => "cursor-away",
            Self::HotkeyToggle => "hotkey-toggle",
            Self::TrayHide => "tray-hide",
            Self::FrontendClose => "frontend-close",
        }
    }
}

#[derive(Debug, Clone)]
pub struct RingCloseMonitor {
    started_at_ms: u64,
    last_activity_at_ms: u64,
    last_cursor: (i32, i32),
    outside_since_ms: Option<u64>,
    first_native_event_ms: Option<u64>,
    last_native_over_ms: Option<u64>,
    automatic_drag: bool,
    active: bool,
}

#[derive(Debug, Clone, Copy)]
pub struct RingCloseInput {
    pub now_ms: u64,
    pub cursor: (i32, i32),
    pub cursor_inside: bool,
    pub primary_button_down: bool,
    pub escape_pressed: bool,
}

impl RingCloseMonitor {
    pub fn new(now_ms: u64, cursor: (i32, i32), automatic_drag: bool) -> Self {
        Self {
            started_at_ms: now_ms,
            last_activity_at_ms: now_ms,
            last_cursor: cursor,
            outside_since_ms: None,
            first_native_event_ms: None,
            last_native_over_ms: None,
            automatic_drag,
            active: true,
        }
    }

    pub fn record_native_over(&mut self, now_ms: u64) {
        self.first_native_event_ms.get_or_insert(now_ms);
        self.last_native_over_ms = Some(now_ms);
    }

    pub fn native_drop(&mut self, on_segment: bool) -> Option<RingHideReason> {
        self.hide(if on_segment {
            RingHideReason::DropOnSegment
        } else {
            RingHideReason::DropOutside
        })
    }

    pub fn native_leave(&mut self) -> Option<RingHideReason> {
        self.hide(RingHideReason::NativeLeave)
    }

    pub fn poll(&mut self, input: RingCloseInput) -> Option<RingHideReason> {
        if !self.active {
            return None;
        }

        if input.cursor != self.last_cursor {
            self.last_cursor = input.cursor;
            self.last_activity_at_ms = input.now_ms;
        }

        if input.escape_pressed {
            return self.hide(RingHideReason::Escape);
        }
        if self.automatic_drag && !input.primary_button_down {
            return self.hide(RingHideReason::PrimaryButtonUp);
        }
        if self.automatic_drag
            && !input.primary_button_down
            && input.now_ms.saturating_sub(self.last_activity_at_ms) >= 300
        {
            return self.hide(RingHideReason::TouchpadIdle);
        }
        if let Some(first_event) = self.first_native_event_ms {
            let last_over = self.last_native_over_ms.unwrap_or(first_event);
            if input.now_ms.saturating_sub(last_over) > 400 {
                return self.hide(RingHideReason::NativeDragStalled);
            }
        }
        if input.now_ms.saturating_sub(self.started_at_ms) >= 20_000 {
            return self.hide(RingHideReason::SafetyTimeout);
        }

        if !input.cursor_inside && !input.primary_button_down {
            let since = self.outside_since_ms.get_or_insert(input.now_ms);
            if input.now_ms.saturating_sub(*since) >= 1_500 {
                return self.hide(RingHideReason::CursorAway);
            }
        } else {
            self.outside_since_ms = None;
        }
        None
    }

    pub fn hide(&mut self, reason: RingHideReason) -> Option<RingHideReason> {
        if !self.active {
            return None;
        }
        self.active = false;
        Some(reason)
    }
}

pub fn logical_primary_button_down(left_down: bool, right_down: bool, swapped: bool) -> bool {
    if swapped {
        right_down
    } else {
        left_down
    }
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

    #[test]
    fn ring_close_monitor_handles_drop_on_segment_and_outside() {
        let mut segment = RingCloseMonitor::new(0, (0, 0), true);
        assert_eq!(
            segment.native_drop(true),
            Some(RingHideReason::DropOnSegment)
        );
        assert_eq!(segment.native_drop(true), None);

        let mut outside = RingCloseMonitor::new(0, (0, 0), true);
        assert_eq!(
            outside.native_drop(false),
            Some(RingHideReason::DropOutside)
        );
    }

    #[test]
    fn ring_close_monitor_detects_swapped_primary_button_release() {
        assert!(logical_primary_button_down(false, true, true));
        assert!(!logical_primary_button_down(true, false, true));

        let mut monitor = RingCloseMonitor::new(0, (10, 10), true);
        let reason = monitor.poll(RingCloseInput {
            now_ms: 25,
            cursor: (10, 10),
            cursor_inside: true,
            primary_button_down: false,
            escape_pressed: false,
        });
        assert_eq!(reason, Some(RingHideReason::PrimaryButtonUp));
    }

    #[test]
    fn ring_close_monitor_handles_touchpad_end_without_mouse_up_event() {
        let mut monitor = RingCloseMonitor::new(0, (10, 10), true);
        let reason = monitor.poll(RingCloseInput {
            now_ms: 300,
            cursor: (10, 10),
            cursor_inside: true,
            primary_button_down: false,
            escape_pressed: false,
        });
        assert_eq!(reason, Some(RingHideReason::PrimaryButtonUp));
    }

    #[test]
    fn ring_close_monitor_handles_native_leave_escape_timeouts_and_cursor_away() {
        let mut left = RingCloseMonitor::new(0, (0, 0), true);
        assert_eq!(left.native_leave(), Some(RingHideReason::NativeLeave));

        let mut escape = RingCloseMonitor::new(0, (0, 0), false);
        assert_eq!(
            escape.poll(RingCloseInput {
                now_ms: 10,
                cursor: (0, 0),
                cursor_inside: true,
                primary_button_down: false,
                escape_pressed: true,
            }),
            Some(RingHideReason::Escape)
        );

        let mut timeout = RingCloseMonitor::new(0, (0, 0), false);
        assert_eq!(
            timeout.poll(RingCloseInput {
                now_ms: 20_000,
                cursor: (0, 0),
                cursor_inside: true,
                primary_button_down: true,
                escape_pressed: false,
            }),
            Some(RingHideReason::SafetyTimeout)
        );

        let mut away = RingCloseMonitor::new(0, (0, 0), false);
        let input = |now_ms| RingCloseInput {
            now_ms,
            cursor: (1_000, 1_000),
            cursor_inside: false,
            primary_button_down: false,
            escape_pressed: false,
        };
        assert_eq!(away.poll(input(0)), None);
        assert_eq!(away.poll(input(1_499)), None);
        assert_eq!(away.poll(input(1_500)), Some(RingHideReason::CursorAway));
    }

    #[test]
    fn ring_close_monitor_stalls_when_native_over_events_stop_and_hide_is_idempotent() {
        let mut monitor = RingCloseMonitor::new(0, (0, 0), false);
        monitor.record_native_over(100);
        monitor.record_native_over(200);
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 601,
                cursor: (0, 0),
                cursor_inside: true,
                primary_button_down: true,
                escape_pressed: false,
            }),
            Some(RingHideReason::NativeDragStalled)
        );
        assert_eq!(monitor.hide(RingHideReason::Escape), None);
    }
}
