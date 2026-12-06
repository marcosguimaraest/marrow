//! Geometry for taskbar placement and the widget's internal layout.
//!
//! All entry points are pure so they can be unit tested without Win32. Screen
//! values are physical pixels; `96`-dpi design values are scaled by the target
//! monitor DPI before use.

/// An integer rectangle in screen or taskbar coordinates.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct BarRect {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

impl BarRect {
    pub const fn new(left: i32, top: i32, right: i32, bottom: i32) -> Self {
        Self {
            left,
            top,
            right,
            bottom,
        }
    }

    pub fn width(&self) -> i32 {
        (self.right - self.left).max(0)
    }

    pub fn height(&self) -> i32 {
        (self.bottom - self.top).max(0)
    }

    pub fn intersects(&self, other: &BarRect) -> bool {
        self.left < other.right
            && other.left < self.right
            && self.top < other.bottom
            && other.top < self.bottom
    }

    pub fn contains(&self, other: BarRect) -> bool {
        self.left <= other.left
            && self.top <= other.top
            && self.right >= other.right
            && self.bottom >= other.bottom
    }
}

/// Widget height at 96 dpi. Matches the verified 36 px row inside a 48 px bar.
pub const WIDGET_HEIGHT_96: i32 = 36;
/// Running and paused widget width at 96 dpi.
pub const WIDGET_RUNNING_WIDTH_96: i32 = 266;
/// Compact idle widget width at 96 dpi.
pub const WIDGET_IDLE_WIDTH_96: i32 = 106;
/// Vertical inset from the bar edge to the widget at 96 dpi.
pub const BAR_VERTICAL_MARGIN_96: i32 = 6;
/// Minimum gap kept between the widget and the bar edge.
pub const ANCHOR_MARGIN_96: i32 = 18;
/// Free space required on both sides of the widget.
pub const CLEARANCE_96: i32 = 8;
/// Search step while scanning for a free segment.
pub const SEARCH_STEP_96: i32 = 4;

/// Scale a 96-dpi design value to the target DPI, rounding to nearest.
pub fn scale(value_96: i32, dpi: u32) -> i32 {
    (value_96 as f64 * dpi as f64 / 96.0).round() as i32
}

pub fn widget_width_96(idle: bool) -> i32 {
    if idle {
        WIDGET_IDLE_WIDTH_96
    } else {
        WIDGET_RUNNING_WIDTH_96
    }
}

/// A widget placement inside a taskbar.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WidgetPlacement {
    /// The widget rectangle in screen coordinates.
    pub widget: BarRect,
    /// The guard rectangle the widget needs free of Windows controls.
    pub guard: BarRect,
}

impl WidgetPlacement {
    pub fn is_clear_of(&self, occupied: &[BarRect]) -> bool {
        !occupied
            .iter()
            .any(|control| control.intersects(&self.guard))
    }
}

/// Find the first free segment on a bar.
///
/// `occupied` holds Windows control rectangles in screen coordinates.
/// `is_blank` receives the padded guard rectangle and reports whether the
/// taskbar pixels there are visually uniform; the caller owns pixel capture so
/// this stays testable.
pub fn find_placement(
    bar: BarRect,
    occupied: &[BarRect],
    idle: bool,
    dpi: u32,
    is_blank: impl Fn(BarRect) -> bool,
) -> Option<WidgetPlacement> {
    let width = scale(widget_width_96(idle), dpi);
    let height = scale(WIDGET_HEIGHT_96, dpi);
    let margin = scale(ANCHOR_MARGIN_96, dpi);
    let clearance = scale(CLEARANCE_96, dpi);
    let step = scale(SEARCH_STEP_96, dpi).max(1);
    let top = bar.top + (bar.height() - height) / 2;

    let padded_height = scale(WIDGET_HEIGHT_96 + BAR_VERTICAL_MARGIN_96 * 2, dpi);
    if dpi == 0 || bar.width() < width + margin * 2 || bar.height() < padded_height {
        return None;
    }

    let max_offset = bar.width() - width - margin;
    let mut offset = margin;
    while offset <= max_offset {
        let widget = BarRect::new(
            bar.left + offset,
            top,
            bar.left + offset + width,
            top + height,
        );
        let guard = BarRect::new(
            widget.left - clearance,
            bar.top,
            widget.right + clearance,
            bar.bottom,
        );
        let placement = WidgetPlacement { widget, guard };
        if placement.is_clear_of(occupied) && is_blank(guard) {
            return Some(placement);
        }
        offset += step;
    }
    None
}

/// A float rectangle for text placement.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct RectF {
    pub left: f32,
    pub top: f32,
    pub right: f32,
    pub bottom: f32,
}

impl RectF {
    pub fn width(&self) -> f32 {
        (self.right - self.left).max(0.0)
    }

    pub fn height(&self) -> f32 {
        (self.bottom - self.top).max(0.0)
    }
}

/// Internal layout for one widget surface, in physical pixels.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct WidgetMetrics {
    pub width: f32,
    pub height: f32,
    pub icon: RectF,
    pub icon_font: f32,
    pub title: RectF,
    pub title_font: f32,
    pub milestone: RectF,
    pub milestone_font: f32,
    pub timer: RectF,
    pub timer_font: f32,
}

/// Derive the internal layout from the surface size and DPI scale.
///
/// The base numbers come from the verified prototype at 100% scaling.
pub fn widget_metrics(width: i32, height: i32, scale_factor: f32, idle: bool) -> WidgetMetrics {
    let w = width as f32;
    let h = height as f32;
    let s = scale_factor.max(0.1);
    let icon_size = 22.0 * s;
    let icon_top = ((h - icon_size) / 2.0).max(2.0 * s);
    let text_left = 40.0 * s;
    // Reserve room on the right for the timer column.
    let timer_width = 78.0 * s;
    let text_right = if idle {
        w - 6.0 * s
    } else {
        w - timer_width - 18.0 * s
    };
    let timer = RectF {
        left: w - timer_width - 6.0 * s,
        top: 6.0 * s,
        right: w - 6.0 * s,
        bottom: 30.0 * s,
    };
    WidgetMetrics {
        width: w,
        height: h,
        icon: RectF {
            left: 8.0 * s,
            top: icon_top,
            right: 8.0 * s + icon_size,
            bottom: icon_top + icon_size,
        },
        icon_font: 20.0 * s,
        title: RectF {
            left: text_left,
            top: 0.0,
            right: text_right,
            bottom: 18.0 * s,
        },
        title_font: 14.0 * s,
        milestone: RectF {
            left: text_left,
            top: 18.0 * s,
            right: text_right,
            bottom: 18.0 * s + 14.0 * s,
        },
        milestone_font: 10.5 * s,
        timer,
        timer_font: 18.0 * s,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bar() -> BarRect {
        BarRect::new(0, 1032, 1920, 1080)
    }

    #[test]
    fn scales_design_values_by_dpi() {
        assert_eq!(scale(48, 96), 48);
        assert_eq!(scale(48, 144), 72);
        assert_eq!(scale(48, 192), 96);
        assert_eq!(scale(1, 125), 1);
    }

    #[test]
    fn picks_the_first_free_segment() {
        // A control blocks the first candidate; the widget lands clear of it.
        let occupied = [BarRect::new(0, 1032, 300, 1080)];
        let placement = find_placement(bar(), &occupied, false, 96, |_| true).unwrap();
        assert!(placement.widget.left >= 300);
        assert_eq!(placement.widget.width(), WIDGET_RUNNING_WIDTH_96);
        assert_eq!(placement.widget.top, 1032 + BAR_VERTICAL_MARGIN_96);
        // The guard keeps 8 px of clearance from the control.
        assert_eq!(placement.guard.left, placement.widget.left - CLEARANCE_96);
    }

    #[test]
    fn honours_visual_blankness() {
        let placement = find_placement(bar(), &[], false, 96, |candidate| {
            // Only accept once the scan has passed x = 800.
            candidate.left >= 800
        })
        .unwrap();
        assert!(placement.widget.left >= 800);
    }

    #[test]
    fn returns_none_when_no_space_is_free() {
        let occupied = [BarRect::new(-10, 1032, 1930, 1080)];
        assert!(find_placement(bar(), &occupied, false, 96, |_| true).is_none());
        // A bar narrower than the widget cannot host it.
        let narrow = BarRect::new(0, 1032, 200, 1080);
        assert!(find_placement(narrow, &[], false, 96, |_| true).is_none());
    }

    #[test]
    fn a_control_that_moves_into_the_guard_invalidates_the_retained_slot() {
        let slot = find_placement(bar(), &[], false, 96, |_| true).unwrap();
        let new_control = BarRect::new(slot.guard.left, bar().top, slot.widget.left, bar().bottom);
        assert!(!slot.is_clear_of(&[new_control]));
        let relocated = find_placement(bar(), &[new_control], false, 96, |_| true).unwrap();
        assert!(relocated.is_clear_of(&[new_control]));
        assert_ne!(relocated.widget, slot.widget);
    }

    #[test]
    fn idle_widget_is_narrower() {
        let idle = find_placement(bar(), &[], true, 96, |_| true).unwrap();
        let running = find_placement(bar(), &[], false, 96, |_| true).unwrap();
        assert_eq!(idle.widget.width(), WIDGET_IDLE_WIDTH_96);
        assert!(idle.widget.width() < running.widget.width());
    }

    #[test]
    fn dpi_scales_widget_and_placement() {
        let scaled_bar = BarRect::new(-1920, 1080 - scale(48, 144), 0, 1080);
        let placement = find_placement(scaled_bar, &[], false, 144, |_| true).unwrap();
        assert_eq!(
            placement.widget.width(),
            scale(WIDGET_RUNNING_WIDTH_96, 144)
        );
        assert_eq!(placement.widget.height(), scale(WIDGET_HEIGHT_96, 144));
        assert_eq!(
            placement.widget.top - scaled_bar.top,
            scale(BAR_VERTICAL_MARGIN_96, 144)
        );
        assert!(scaled_bar.contains(placement.guard));
        assert!(scaled_bar.contains(placement.widget));
    }

    #[test]
    fn refuses_bars_without_room_for_vertical_padding() {
        for (dpi, minimum) in [(96, 48), (120, 60), (144, 72)] {
            for height in 36..minimum {
                let undersized = BarRect::new(0, -height, 1920, 0);
                assert!(find_placement(undersized, &[], false, dpi, |_| true).is_none());
            }
            let sized = BarRect::new(0, -minimum, 1920, 0);
            let placement = find_placement(sized, &[], false, dpi, |_| true).unwrap();
            assert!(sized.contains(placement.guard));
            assert!(sized.contains(placement.widget));
        }
    }

    #[test]
    fn metrics_keep_text_inside_the_surface() {
        let metrics = widget_metrics(266, 36, 1.0, false);
        assert!(metrics.icon.right <= metrics.title.left);
        assert!(metrics.title.left < metrics.title.right);
        assert!(metrics.timer.left >= metrics.title.right);
        assert!(metrics.timer.right <= metrics.width);
        assert!(metrics.title.bottom <= metrics.height);
        // A long title is trimmed by the renderer, not by shrinking the timer.
        assert!(metrics.title.right < metrics.timer.left + metrics.timer.width());
    }

    #[test]
    fn idle_metrics_fit_the_compact_surface() {
        let metrics = widget_metrics(WIDGET_IDLE_WIDTH_96, 36, 1.0, true);
        assert!(metrics.icon.right <= metrics.width);
        assert!(metrics.title.right <= metrics.width);
        assert!(metrics.title.width() >= 60.0);
    }
}
