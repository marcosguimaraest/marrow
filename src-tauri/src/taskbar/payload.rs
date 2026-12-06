//! Wire payload for `set_taskbar_widget` and its sanitized native model.
//!
//! The frontend sends camelCase fields. Nothing from the wire reaches Win32
//! unvalidated: colors fall back to the Marrow defaults, the countdown is
//! clamped, and text is trimmed and truncated.

use serde::Deserialize;

use super::color::Rgb;

/// Default running pulse color (`forest-dark`).
pub const DEFAULT_RUNNING_COLOR: &str = "#13542e";
/// Default idle pulse color (`terracotta`).
pub const DEFAULT_IDLE_COLOR: &str = "#c04b12";
/// The paused tint is fixed and always steady.
pub const PAUSED_COLOR: &str = "#f2a900";

/// Upper bound for the countdown so a bogus value cannot overflow the clock.
pub const MAX_SECONDS: i64 = 99 * 3600 + 59 * 60 + 59;
/// Maximum length, in characters, kept from a title or milestone.
pub const MAX_TEXT_CHARS: usize = 160;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TaskbarWidgetState {
    Idle,
    Running,
    Paused,
}

/// The raw command argument. The only IPC argument name is `payload`.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskbarWidgetPayload {
    pub state: TaskbarWidgetState,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub milestone: Option<String>,
    pub seconds: i64,
    #[serde(default = "default_running_color")]
    pub running_color: String,
    #[serde(default = "default_idle_color")]
    pub idle_color: String,
}

fn default_running_color() -> String {
    DEFAULT_RUNNING_COLOR.to_string()
}

fn default_idle_color() -> String {
    DEFAULT_IDLE_COLOR.to_string()
}

/// A validated widget state with parsed colors and bounded text.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WidgetModel {
    pub state: TaskbarWidgetState,
    pub title: Option<String>,
    pub milestone: Option<String>,
    pub seconds: i64,
    pub running: Rgb,
    pub idle: Rgb,
}

impl WidgetModel {
    /// The wash color for the current state. Paused ignores the pulse inputs.
    pub fn wash_base(&self) -> Rgb {
        match self.state {
            TaskbarWidgetState::Idle => self.idle,
            TaskbarWidgetState::Paused => Rgb::parse(PAUSED_COLOR).expect("static color"),
            TaskbarWidgetState::Running => self.running,
        }
    }

    /// The pulse highlight. Running and idle lighten their own base; paused
    /// stays steady so this mirrors the base.
    pub fn wash_highlight(&self) -> Rgb {
        match self.state {
            TaskbarWidgetState::Paused => self.wash_base(),
            _ => self.wash_base().lighten(0.55),
        }
    }

    pub fn is_steady(&self) -> bool {
        matches!(self.state, TaskbarWidgetState::Paused)
    }

    pub fn is_idle(&self) -> bool {
        matches!(self.state, TaskbarWidgetState::Idle)
    }

    /// Format the countdown as `MM:SS`, allowing minute counts over 99.
    pub fn clock(&self) -> String {
        let total = self.seconds.max(0);
        format!("{:02}:{:02}", total / 60, total % 60)
    }

    pub fn accessible_label(&self) -> String {
        let (state, time) = match self.state {
            TaskbarWidgetState::Idle => return "PRONTO".into(),
            TaskbarWidgetState::Running => ("FOCO ATIVO", "Tempo restante"),
            TaskbarWidgetState::Paused => ("EM PAUSA", "Tempo em pausa"),
        };
        let title = self.title.as_deref().unwrap_or("Foco");
        let milestone = self
            .milestone
            .as_ref()
            .map(|milestone| format!(". Marco: {milestone}"))
            .unwrap_or_default();
        format!("{state}. {title}{milestone}. {time}: {}", self.clock())
    }
}

impl TaskbarWidgetPayload {
    /// Sanitize the wire payload into a native model. Invalid colors fall back
    /// to the Marrow defaults rather than reaching Win32 as-is.
    pub fn sanitize(self) -> WidgetModel {
        WidgetModel {
            state: self.state,
            title: clean_text(self.title),
            milestone: clean_text(self.milestone),
            seconds: self.seconds.clamp(0, MAX_SECONDS),
            running: Rgb::parse(&self.running_color)
                .unwrap_or_else(|| Rgb::parse(DEFAULT_RUNNING_COLOR).expect("static color")),
            idle: Rgb::parse(&self.idle_color)
                .unwrap_or_else(|| Rgb::parse(DEFAULT_IDLE_COLOR).expect("static color")),
        }
    }
}

/// Trim, drop empty, strip control characters, and cap the character count.
fn clean_text(value: Option<String>) -> Option<String> {
    let value = value?;
    let filtered: String = value
        .chars()
        .filter(|ch| !ch.is_control() || *ch == '\t')
        .collect();
    let trimmed = filtered.trim();
    if trimmed.is_empty() {
        return None;
    }
    let capped: String = trimmed.chars().take(MAX_TEXT_CHARS).collect();
    Some(capped)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn payload(state: TaskbarWidgetState) -> TaskbarWidgetPayload {
        TaskbarWidgetPayload {
            state,
            title: Some("Revisar capítulo".into()),
            milestone: Some("Entregar manuscrito".into()),
            seconds: 1122,
            running_color: DEFAULT_RUNNING_COLOR.into(),
            idle_color: DEFAULT_IDLE_COLOR.into(),
        }
    }

    #[test]
    fn deserializes_camel_case_and_state_names() {
        let value: TaskbarWidgetPayload = serde_json::from_str(
            r##"{"state":"running","title":"Revisar","milestone":null,"seconds":42,"runningColor":"#13542e","idleColor":"#c04b12"}"##,
        )
        .expect("valid payload");
        assert_eq!(value.state, TaskbarWidgetState::Running);
        assert_eq!(value.seconds, 42);
        assert_eq!(value.running_color, "#13542e");
    }

    #[test]
    fn optional_fields_default() {
        let value: TaskbarWidgetPayload =
            serde_json::from_str(r#"{"state":"idle","seconds":0}"#).expect("legacy payload");
        assert_eq!(value.title, None);
        assert_eq!(value.milestone, None);
        assert_eq!(value.running_color, DEFAULT_RUNNING_COLOR);
        assert_eq!(value.idle_color, DEFAULT_IDLE_COLOR);
    }

    #[test]
    fn rejects_unknown_state() {
        let error =
            serde_json::from_str::<TaskbarWidgetPayload>(r#"{"state":"resting","seconds":0}"#);
        assert!(error.is_err());
    }

    #[test]
    fn sanitize_replaces_invalid_colors() {
        let mut value = payload(TaskbarWidgetState::Running);
        value.running_color = "not-a-color".into();
        value.idle_color = "#zzzzzz".into();
        let model = value.sanitize();
        assert_eq!(model.running, Rgb::parse(DEFAULT_RUNNING_COLOR).unwrap());
        assert_eq!(model.idle, Rgb::parse(DEFAULT_IDLE_COLOR).unwrap());
    }

    #[test]
    fn sanitize_clamps_seconds() {
        let mut value = payload(TaskbarWidgetState::Running);
        value.seconds = -50;
        assert_eq!(value.sanitize().seconds, 0);
        let mut value = payload(TaskbarWidgetState::Running);
        value.seconds = i64::MAX;
        assert_eq!(value.sanitize().seconds, MAX_SECONDS);
    }

    #[test]
    fn sanitize_cleans_text() {
        let mut value = payload(TaskbarWidgetState::Running);
        value.title = Some("  \t  ".into());
        value.milestone = Some("a\u{0}b".into());
        let model = value.sanitize();
        assert_eq!(model.title, None);
        assert_eq!(model.milestone.as_deref(), Some("ab"));

        let mut value = payload(TaskbarWidgetState::Running);
        value.title = Some("x".repeat(MAX_TEXT_CHARS + 40));
        assert_eq!(
            value.sanitize().title.unwrap().chars().count(),
            MAX_TEXT_CHARS
        );
    }

    #[test]
    fn idle_and_running_colors_are_tracked_independently() {
        let mut value = payload(TaskbarWidgetState::Running);
        value.running_color = "#010203".into();
        value.idle_color = "#0a0b0c".into();
        let model = value.sanitize();
        assert_eq!(model.running, Rgb::new(1, 2, 3));
        assert_eq!(model.idle, Rgb::new(10, 11, 12));

        let mut idle = payload(TaskbarWidgetState::Idle);
        idle.running_color = "#010203".into();
        idle.idle_color = "#0a0b0c".into();
        // Idle uses its own color and keeps the running choice untouched.
        assert_eq!(idle.sanitize().wash_base(), Rgb::new(10, 11, 12));
    }

    #[test]
    fn paused_is_always_steady_amber() {
        let model = payload(TaskbarWidgetState::Paused).sanitize();
        assert!(model.is_steady());
        assert_eq!(model.wash_base(), Rgb::parse(PAUSED_COLOR).unwrap());
        assert_eq!(model.wash_highlight(), model.wash_base());
    }

    #[test]
    fn clock_formats_minutes_and_seconds() {
        let mut model = payload(TaskbarWidgetState::Running).sanitize();
        model.seconds = 1122;
        assert_eq!(model.clock(), "18:42");
        model.seconds = 5;
        assert_eq!(model.clock(), "00:05");
        model.seconds = 6000;
        assert_eq!(model.clock(), "100:00");
    }

    #[test]
    fn accessible_label_describes_the_current_clock_and_session() {
        assert_eq!(
            payload(TaskbarWidgetState::Idle)
                .sanitize()
                .accessible_label(),
            "PRONTO"
        );
        assert_eq!(
            payload(TaskbarWidgetState::Running)
                .sanitize()
                .accessible_label(),
            "FOCO ATIVO. Revisar capítulo. Marco: Entregar manuscrito. Tempo restante: 18:42"
        );
        let mut paused = payload(TaskbarWidgetState::Paused).sanitize();
        paused.milestone = None;
        assert_eq!(
            paused.accessible_label(),
            "EM PAUSA. Revisar capítulo. Tempo em pausa: 18:42"
        );
    }
}
