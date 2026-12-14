//! Native Windows taskbar focus widget.
//!
//! The frontend owns the session and pushes a compact state through the
//! `set_taskbar_widget` command. This module renders a companion on each eligible
//! Explorer taskbar while Marrow's `main` window is visible, including when
//! minimized. The surfaces clear when `main` is hidden or Marrow exits.
//!
//! Design constraints that shaped the implementation:
//!
//! - The shell owns taskbar stacking, so the widget is a layered **child** of
//!   each Explorer taskbar (`Shell_TrayWnd` / `Shell_SecondaryTrayWnd`) rather
//!   than an owned top-level popup, which a taskbar restack can cover.
//! - The full-width tint is a separate, input-transparent layered window so
//!   Windows controls and blank taskbar clicks keep working. Only the compact
//!   widget card captures input, and only to restore `main`.
//! - The animation phase is derived from a native clock shared by every
//!   surface, so the copies stay in sync and do not depend on frontend ticks.
//! - Text, including the literal color goose, is rendered with DirectWrite on
//!   an `ID2D1DeviceContext` with color fonts enabled.

mod animation;
mod color;
mod layout;
mod payload;
mod theme;

#[cfg(windows)]
mod platform;

#[cfg(not(windows))]
mod platform {
    //! Non-Windows fallback so the shell still builds off Windows. The
    //! companion surface is Windows-only; the command becomes a no-op.

    use super::payload::WidgetModel;
    use tauri::AppHandle;

    #[derive(Default)]
    pub struct Controller;

    impl Controller {
        pub fn start(_app: AppHandle) -> Self {
            Self
        }

        pub fn apply(&self, _model: WidgetModel) -> Result<(), String> {
            Ok(())
        }

        pub fn shutdown(&self) {}
    }
}

pub use payload::TaskbarWidgetPayload;
pub use platform::Controller;

/// Record the latest widget state. The argument name is fixed by the IPC
/// contract as `payload`.
#[tauri::command]
pub fn set_taskbar_widget(
    controller: tauri::State<'_, Controller>,
    payload: TaskbarWidgetPayload,
) -> Result<(), String> {
    controller.apply(payload.sanitize())
}

/// Build the invoke handler for the app-level command set. Keeping the
/// `generate_handler!` expansion in this module lets the shell stay thin.
pub fn invoke_handler() -> impl Fn(tauri::ipc::Invoke<tauri::Wry>) -> bool + Send + Sync + 'static {
    tauri::generate_handler![set_taskbar_widget]
}
