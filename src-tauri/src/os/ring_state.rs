//! Pure Rust drag-ring state machine and file classification logic.

use serde::{Deserialize, Serialize};
use std::path::Path;

pub const NATIVE_LEAVE_GRACE_MS: u64 = 250;
pub const NATIVE_OVER_STALL_MS: u64 = 400;
pub const POPOVER_INACTIVITY_TIMEOUT_MS: u64 = 60_000;
pub const RESULT_AUTO_HIDE_MS: u64 = 4_000;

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
    Dropping,
    PopoverOpen,
    Running,
    Result,
    Hidden,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RingHideReason {
    DropOnSegment,
    DropOnCenter,
    DropOutside,
    NativeDrop,
    PrimaryButtonUp,
    NativeLeave,
    NativeDragStalled,
    TouchpadIdle,
    Escape,
    OutsideClick,
    Cancel,
    ResultTimeout,
    PopoverInactivityTimeout,
    FocusFailedFallback,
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
            Self::DropOnCenter => "drop-on-center",
            Self::DropOutside => "drop-outside",
            Self::NativeDrop => "native-drop",
            Self::PrimaryButtonUp => "primary-button-up",
            Self::NativeLeave => "native-leave",
            Self::NativeDragStalled => "native-drag-stalled",
            Self::TouchpadIdle => "touchpad-idle",
            Self::Escape => "escape",
            Self::OutsideClick => "outside-click",
            Self::Cancel => "cancel",
            Self::ResultTimeout => "result-timeout",
            Self::PopoverInactivityTimeout => "popover-inactivity-timeout",
            Self::FocusFailedFallback => "focus-failed-fallback",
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
    leave_pending_since_ms: Option<u64>,
    popover_last_activity_ms: Option<u64>,
    result_shown_at_ms: Option<u64>,
    result_hovered: bool,
    in_overlay: bool,
    dropping: bool,
    post_drop_ui_active: bool,
    running: bool,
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
            leave_pending_since_ms: None,
            popover_last_activity_ms: None,
            result_shown_at_ms: None,
            result_hovered: false,
            in_overlay: false,
            dropping: false,
            post_drop_ui_active: false,
            running: false,
            automatic_drag,
            active: true,
        }
    }

    pub fn record_native_over(&mut self, now_ms: u64) {
        if !self.active {
            return;
        }
        self.first_native_event_ms.get_or_insert(now_ms);
        self.last_native_over_ms = Some(now_ms);
        self.last_activity_at_ms = now_ms;
        self.in_overlay = true;
        self.leave_pending_since_ms = None;
    }

    /// Marks that a drop event arrived. Drop ALWAYS wins over leave, button-up,
    /// stalled-over, touchpad-idle, cursor-away, and safety timeout checks.
    pub fn begin_drop(&mut self) {
        if !self.active {
            return;
        }
        self.dropping = true;
        self.leave_pending_since_ms = None;
        self.outside_since_ms = None;
    }

    pub fn set_post_drop_ui_active(&mut self, active: bool) {
        self.post_drop_ui_active = active;
        if active {
            self.leave_pending_since_ms = None;
            self.outside_since_ms = None;
        }
    }

    pub fn enter_popover_open(&mut self, now_ms: u64) {
        self.dropping = false;
        self.running = false;
        self.result_shown_at_ms = None;
        self.result_hovered = false;
        self.post_drop_ui_active = true;
        self.popover_last_activity_ms = Some(now_ms);
        self.leave_pending_since_ms = None;
        self.outside_since_ms = None;
    }

    pub fn record_popover_activity(&mut self, now_ms: u64) {
        if self.popover_last_activity_ms.is_some() {
            self.popover_last_activity_ms = Some(now_ms);
        }
    }

    pub fn enter_running(&mut self) {
        self.dropping = false;
        self.running = true;
        self.post_drop_ui_active = true;
        self.result_shown_at_ms = None;
        self.result_hovered = false;
    }

    pub fn enter_result(&mut self, now_ms: u64, hovered: bool) {
        self.dropping = false;
        self.running = false;
        self.post_drop_ui_active = true;
        self.popover_last_activity_ms = None;
        self.result_shown_at_ms = Some(now_ms);
        self.result_hovered = hovered;
    }

    pub fn set_result_hovered(&mut self, hovered: bool, now_ms: u64) {
        self.result_hovered = hovered;
        if !hovered && self.result_shown_at_ms.is_some() {
            self.result_shown_at_ms = Some(now_ms);
        }
    }

    pub fn on_outside_click(&mut self) -> Option<RingHideReason> {
        if !self.active || self.running || self.dropping {
            return None;
        }
        self.hide(RingHideReason::OutsideClick)
    }

    pub fn is_dropping(&self) -> bool {
        self.dropping
    }

    pub fn native_drop(&mut self, on_segment: bool) -> Option<RingHideReason> {
        self.begin_drop();
        self.hide(if on_segment {
            RingHideReason::DropOnSegment
        } else {
            RingHideReason::DropOutside
        })
    }

    /// Records a native leave event without immediately cancelling a drop that
    /// may arrive milliseconds before/after leave.
    pub fn native_leave(&mut self, now_ms: u64) {
        if !self.active || self.dropping || self.post_drop_ui_active {
            return;
        }
        self.in_overlay = false;
        self.leave_pending_since_ms.get_or_insert(now_ms);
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

        // Result toast auto-hides after 4s unless hovered.
        if let Some(shown_at) = self.result_shown_at_ms {
            if !self.result_hovered
                && input.now_ms.saturating_sub(shown_at) >= RESULT_AUTO_HIDE_MS
            {
                return self.hide(RingHideReason::ResultTimeout);
            }
            return None;
        }

        // Popover stays open while user works; hides after 60s of inactivity.
        if let Some(last_pop) = self.popover_last_activity_ms {
            if !self.running
                && input.now_ms.saturating_sub(last_pop) >= POPOVER_INACTIVITY_TIMEOUT_MS
            {
                return self.hide(RingHideReason::PopoverInactivityTimeout);
            }
            return None;
        }

        // Drop handling and post-drop UI suppress all automatic close timers.
        if self.dropping || self.post_drop_ui_active || self.running {
            return None;
        }

        if let Some(leave_since) = self.leave_pending_since_ms {
            if input.now_ms.saturating_sub(leave_since) >= NATIVE_LEAVE_GRACE_MS {
                return self.hide(RingHideReason::NativeLeave);
            }
        }

        let native_over_active = self.in_overlay
            && self
                .last_native_over_ms
                .map(|last| input.now_ms.saturating_sub(last) <= NATIVE_OVER_STALL_MS)
                .unwrap_or(false);

        if self.automatic_drag && !input.primary_button_down && !native_over_active {
            if input.now_ms.saturating_sub(self.last_activity_at_ms) >= 300 {
                return self.hide(RingHideReason::TouchpadIdle);
            }
            return self.hide(RingHideReason::PrimaryButtonUp);
        }
        if let Some(first_event) = self.first_native_event_ms {
            let last_over = self.last_native_over_ms.unwrap_or(first_event);
            if input.now_ms.saturating_sub(last_over) > NATIVE_OVER_STALL_MS {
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
        self.dropping = false;
        self.running = false;
        self.post_drop_ui_active = false;
        self.popover_last_activity_ms = None;
        self.result_shown_at_ms = None;
        self.result_hovered = false;
        self.leave_pending_since_ms = None;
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

    pub fn on_begin_drop(&mut self) {
        if self.phase == DragRingPhase::RingVisible {
            self.phase = DragRingPhase::Dropping;
        }
    }

    pub fn on_open_popover(&mut self) {
        if matches!(
            self.phase,
            DragRingPhase::RingVisible | DragRingPhase::Dropping | DragRingPhase::PopoverOpen
        ) {
            self.phase = DragRingPhase::PopoverOpen;
        }
    }

    pub fn on_start_running(&mut self) {
        if matches!(
            self.phase,
            DragRingPhase::RingVisible | DragRingPhase::Dropping | DragRingPhase::PopoverOpen
        ) {
            self.phase = DragRingPhase::Running;
        }
    }

    pub fn on_show_result(&mut self) {
        if matches!(self.phase, DragRingPhase::Running | DragRingPhase::PopoverOpen) {
            self.phase = DragRingPhase::Result;
        }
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
        "jpg" | "jpeg" | "png" | "webp" | "svg" | "heic" | "heif" | "bmp" => FileGroup::Image,
        "doc" | "docx" | "xls" | "xlsx" | "ppt" | "pptx" | "csv" => FileGroup::Office,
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

        machine.on_begin_drop();
        assert_eq!(machine.phase, DragRingPhase::Dropping);

        machine.on_drop_or_cancel();
        assert_eq!(machine.phase, DragRingPhase::Hidden);
        assert!(machine.paths.is_empty());
    }

    #[test]
    fn test_state_machine_popover_running_result_transitions() {
        let mut machine = DragRingMachine::default();
        machine.on_mouse_down(0, 0);
        machine.on_drag_confirmed(50, 50, vec!["doc.pdf".to_string()]);
        machine.on_begin_drop();
        machine.on_open_popover();
        assert_eq!(machine.phase, DragRingPhase::PopoverOpen);
        machine.on_start_running();
        assert_eq!(machine.phase, DragRingPhase::Running);
        machine.on_show_result();
        assert_eq!(machine.phase, DragRingPhase::Result);
        machine.on_drop_or_cancel();
        assert_eq!(machine.phase, DragRingPhase::Hidden);
    }

    #[test]
    fn test_popover_suppresses_auto_hide_and_closes_on_60s_timeout_or_outside_click() {
        let mut monitor = RingCloseMonitor::new(0, (100, 100), true);
        monitor.enter_popover_open(100);
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 59_000,
                cursor: (900, 900),
                cursor_inside: false,
                primary_button_down: false,
                escape_pressed: false,
            }),
            None
        );
        // Activity resets the 60s clock
        monitor.record_popover_activity(59_000);
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 118_000,
                cursor: (900, 900),
                cursor_inside: false,
                primary_button_down: false,
                escape_pressed: false,
            }),
            None
        );
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 119_000,
                cursor: (900, 900),
                cursor_inside: false,
                primary_button_down: false,
                escape_pressed: false,
            }),
            Some(RingHideReason::PopoverInactivityTimeout)
        );

        let mut click_out = RingCloseMonitor::new(0, (100, 100), true);
        click_out.enter_popover_open(100);
        assert_eq!(click_out.on_outside_click(), Some(RingHideReason::OutsideClick));
    }

    #[test]
    fn test_running_ignores_outside_click_and_result_pauses_on_hover() {
        let mut monitor = RingCloseMonitor::new(0, (100, 100), true);
        monitor.enter_running();
        assert_eq!(monitor.on_outside_click(), None);

        monitor.enter_result(1_000, true);
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 10_000,
                cursor: (100, 100),
                cursor_inside: true,
                primary_button_down: false,
                escape_pressed: false,
            }),
            None
        );
        monitor.set_result_hovered(false, 10_000);
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 13_999,
                cursor: (500, 500),
                cursor_inside: false,
                primary_button_down: false,
                escape_pressed: false,
            }),
            None
        );
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 14_000,
                cursor: (500, 500),
                cursor_inside: false,
                primary_button_down: false,
                escape_pressed: false,
            }),
            Some(RingHideReason::ResultTimeout)
        );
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
    fn ring_close_monitor_drop_wins_over_leave_button_up_and_timeouts() {
        let mut monitor = RingCloseMonitor::new(0, (100, 100), true);
        monitor.record_native_over(50);
        monitor.native_leave(120);
        monitor.begin_drop();
        assert!(monitor.is_dropping());
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 25_000,
                cursor: (900, 900),
                cursor_inside: false,
                primary_button_down: false,
                escape_pressed: false,
            }),
            None
        );
        monitor.native_leave(25_100);
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 26_000,
                cursor: (900, 900),
                cursor_inside: false,
                primary_button_down: false,
                escape_pressed: false,
            }),
            None
        );
        assert_eq!(
            monitor.hide(RingHideReason::DropOnSegment),
            Some(RingHideReason::DropOnSegment)
        );
    }

    #[test]
    fn ring_close_monitor_leave_then_over_again_cancels_hide() {
        let mut monitor = RingCloseMonitor::new(0, (100, 100), true);
        monitor.record_native_over(20);
        monitor.native_leave(50);
        monitor.record_native_over(150);
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 350,
                cursor: (100, 100),
                cursor_inside: true,
                primary_button_down: true,
                escape_pressed: false,
            }),
            None
        );
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 400,
                cursor: (100, 100),
                cursor_inside: true,
                primary_button_down: false,
                escape_pressed: false,
            }),
            None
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
    fn ring_close_monitor_handles_native_leave_escape_timeouts_and_cursor_away() {
        let mut left = RingCloseMonitor::new(0, (0, 0), true);
        left.native_leave(10);
        assert_eq!(
            left.poll(RingCloseInput {
                now_ms: 100,
                cursor: (0, 0),
                cursor_inside: false,
                primary_button_down: true,
                escape_pressed: false,
            }),
            None
        );
        assert_eq!(
            left.poll(RingCloseInput {
                now_ms: 10 + NATIVE_LEAVE_GRACE_MS,
                cursor: (0, 0),
                cursor_inside: false,
                primary_button_down: true,
                escape_pressed: false,
            }),
            Some(RingHideReason::NativeLeave)
        );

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

    #[test]
    fn ring_close_monitor_post_drop_ui_suppresses_auto_hide_except_escape() {
        let mut monitor = RingCloseMonitor::new(0, (0, 0), true);
        monitor.set_post_drop_ui_active(true);
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 30_000,
                cursor: (1000, 1000),
                cursor_inside: false,
                primary_button_down: false,
                escape_pressed: false,
            }),
            None
        );
        assert_eq!(
            monitor.poll(RingCloseInput {
                now_ms: 30_050,
                cursor: (1000, 1000),
                cursor_inside: false,
                primary_button_down: false,
                escape_pressed: true,
            }),
            Some(RingHideReason::Escape)
        );
    }

    #[test]
    fn office_extensions_classify_as_office_group() {
        for ext_file in ["slides.pptx", "legacy.ppt", "book.xlsx", "old.xls", "data.csv", "doc.docx"] {
            assert_eq!(classify_extension(ext_file), FileGroup::Office);
        }
        let classified = classify_selection(&[
            "deck.pptx".to_string(),
            "sheet.xlsx".to_string(),
            "table.csv".to_string(),
        ]);
        assert!(matches!(classified, Some((FileGroup::Office, paths)) if paths.len() == 3));
    }
}
