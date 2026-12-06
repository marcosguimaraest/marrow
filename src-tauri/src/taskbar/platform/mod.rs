//! Worker thread for shell discovery, animation, and taskbar HWNDs.

mod accessibility;
mod discovery;
mod pixels;
mod prefs;
mod renderer;
mod surface;

use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::sync::Mutex;
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager};
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Gdi::HDC;
use windows::Win32::UI::HiDpi::DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2;
use windows::Win32::UI::WindowsAndMessaging::{
    DispatchMessageW, IsIconic, IsWindowVisible, PeekMessageW, TranslateMessage, MSG, PM_REMOVE,
    WM_DISPLAYCHANGE,
};

use super::animation::Pulse;
use super::layout::{self, WidgetPlacement};
use super::payload::WidgetModel;
use super::theme::{ContrastColors, Theme};

use discovery::{ComApartment, DpiScope, ShellAutomation, Taskbar};
use pixels::{ScreenDc, ScreenSampler};
use renderer::Renderer;
use surface::{Card, Surface, WindowClass};

const VISIBLE_FRAME: Duration = Duration::from_millis(16);
const HIDDEN_POLL: Duration = Duration::from_millis(120);
const DISCOVERY_INTERVAL: Duration = Duration::from_millis(600);

enum Command {
    Apply(WidgetModel),
    Shutdown,
}

#[derive(Default)]
pub struct Controller {
    sender: Mutex<Option<Sender<Command>>>,
    worker: Mutex<Option<JoinHandle<()>>>,
}

impl Controller {
    /// Called from Tauri setup on its runtime thread. The worker receives only
    /// the HWND value and can poll minimize state without a Wry round trip.
    pub fn start(app: AppHandle) -> Self {
        let Some(main) = app
            .get_webview_window("main")
            .and_then(|window| window.hwnd().ok())
        else {
            eprintln!("[taskbar] main window handle unavailable during setup");
            return Self::default();
        };
        let main = main.0 as isize;
        let (sender, receiver) = channel();
        let worker = std::thread::Builder::new()
            .name("marrow-taskbar".into())
            .spawn(move || run(app, main, receiver));
        match worker {
            Ok(worker) => Self {
                sender: Mutex::new(Some(sender)),
                worker: Mutex::new(Some(worker)),
            },
            Err(error) => {
                eprintln!("[taskbar] worker spawn failed: {error}");
                Self::default()
            }
        }
    }

    pub fn apply(&self, model: WidgetModel) -> Result<(), String> {
        let sender = self
            .sender
            .lock()
            .map_err(|_| "Taskbar widget state is unavailable")?;
        sender
            .as_ref()
            .ok_or("Taskbar widget worker is unavailable")?
            .send(Command::Apply(model))
            .map_err(|_| "Taskbar widget worker disconnected".into())
    }

    pub fn shutdown(&self) {
        // Recover the lock contents on poison so exit still closes the channel
        // and waits for HWND destruction.
        if let Some(sender) = self
            .sender
            .lock()
            .unwrap_or_else(|error| error.into_inner())
            .take()
        {
            let _ = sender.send(Command::Shutdown);
        }
        if let Some(worker) = self
            .worker
            .lock()
            .unwrap_or_else(|error| error.into_inner())
            .take()
        {
            let _ = worker.join();
        }
    }
}

impl Drop for Controller {
    fn drop(&mut self) {
        self.shutdown();
    }
}

fn run(app: AppHandle, main: isize, receiver: Receiver<Command>) {
    let result = (|| {
        let _dpi = DpiScope::enter(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)?;
        let _com =
            ComApartment::initialize().map_err(|error| format!("COM setup failed: {error}"))?;
        let mut worker = Worker::new(app, main)?;
        worker.run(receiver);
        Ok::<_, String>(())
    })();
    if let Err(error) = result {
        eprintln!("[taskbar] widget setup failed: {error}");
    }
}

struct Entry {
    surface: Surface,
    dark: bool,
    painted: Option<(u64, Theme)>,
}

struct Worker {
    app: AppHandle,
    main: isize,
    entries: Vec<Entry>,
    renderer: Option<Renderer>,
    automation: Option<ShellAutomation>,
    sampler: ScreenSampler,
    screen: Option<ScreenDc>,
    class: WindowClass,
    pulse: Pulse,
    model: Option<WidgetModel>,
    revision: u64,
    last_discovery: Option<Instant>,
    contrast: Option<ContrastColors>,
}

impl Worker {
    fn new(app: AppHandle, main: isize) -> Result<Self, String> {
        let reduce_motion = prefs::reduce_motion();
        let contrast = prefs::contrast_colors();
        Ok(Self {
            app,
            main,
            entries: Vec::new(),
            renderer: None,
            automation: None,
            sampler: ScreenSampler::default(),
            screen: None,
            class: WindowClass::register()?,
            pulse: Pulse::new(reduce_motion || contrast.is_some()),
            model: None,
            revision: 0,
            last_discovery: None,
            contrast,
        })
    }

    fn run(&mut self, receiver: Receiver<Command>) {
        loop {
            let timeout = if self.entries.is_empty() {
                HIDDEN_POLL
            } else {
                VISIBLE_FRAME
            };
            let mut command = match receiver.recv_timeout(timeout) {
                Ok(command) => Some(command),
                Err(RecvTimeoutError::Timeout) => None,
                Err(RecvTimeoutError::Disconnected) => break,
            };
            while let Some(next) = command {
                match next {
                    Command::Apply(model) => self.set_model(model),
                    Command::Shutdown => return,
                }
                command = receiver.try_recv().ok();
            }
            if pump_messages(self.screen.as_ref().map(|screen| screen.color_depth)) {
                self.discard_display_resources();
                self.last_discovery = None;
            }
            self.tick();
        }
    }

    fn set_model(&mut self, model: WidgetModel) {
        if self
            .model
            .as_ref()
            .is_none_or(|current| current.is_idle() != model.is_idle())
        {
            self.last_discovery = None;
        }
        if self.model.as_ref() != Some(&model) {
            self.model = Some(model);
            self.revision = self.revision.wrapping_add(1);
        }
    }

    fn tick(&mut self) {
        let hwnd = HWND(self.main as _);
        let minimized = unsafe { IsWindowVisible(hwnd).as_bool() && IsIconic(hwnd).as_bool() };
        let Some(model) = self.model.as_ref().filter(|_| minimized) else {
            self.discard_display_resources();
            self.last_discovery = None;
            return;
        };
        let idle = model.is_idle();
        self.reconcile(idle);
        self.paint();
    }

    fn reconcile(&mut self, idle: bool) {
        let foreground = discovery::foreground_frame();
        let before = self.entries.len();
        self.entries.retain(|entry| {
            let bar = entry.surface.bar;
            if !entry.surface.still_exists()
                || foreground.is_some_and(|frame| frame.contains(bar.monitor))
            {
                return false;
            }
            // Repair sibling order on visible frames independently of the
            // slower checks for shell controls and placement.
            if let Err(error) = entry.surface.repair_stacking() {
                report_error(bar, &error);
                return false;
            }
            true
        });
        if self.entries.len() != before {
            self.last_discovery = None;
        }
        if self
            .last_discovery
            .is_some_and(|instant| instant.elapsed() < DISCOVERY_INTERVAL)
        {
            return;
        }
        self.last_discovery = Some(Instant::now());
        self.contrast = prefs::contrast_colors();
        self.pulse
            .set_reduce_motion(prefs::reduce_motion() || self.contrast.is_some());

        let mut bars = discovery::enumerate_taskbars();
        bars.retain(|bar| !foreground.is_some_and(|frame| frame.contains(bar.monitor)));
        self.entries
            .retain(|entry| bars.contains(&entry.surface.bar));
        if bars.is_empty() {
            return;
        }
        if self.screen.is_none() {
            match ScreenDc::acquire() {
                Ok(screen) => self.screen = Some(screen),
                Err(error) => {
                    eprintln!("[taskbar] {error}");
                    return;
                }
            }
        }
        let screen = self.screen.as_ref().expect("screen DC").handle;
        if let Err(error) = self.ensure_graphics_and_automation() {
            eprintln!("[taskbar] {error}");
        }

        for bar in bars {
            let index = match self
                .entries
                .iter()
                .position(|entry| entry.surface.bar == bar)
            {
                Some(index) => index,
                None => match Surface::create(&self.class, bar, screen) {
                    Ok(surface) => {
                        self.entries.push(Entry {
                            surface,
                            dark: true,
                            painted: None,
                        });
                        self.entries.len() - 1
                    }
                    Err(error) => {
                        report_error(bar, &error);
                        continue;
                    }
                },
            };
            let entry = &mut self.entries[index];
            let current = entry.surface.card().map(|card| card.placement);
            let placement = checked_placement(
                bar,
                idle,
                current,
                self.automation.as_ref(),
                &mut self.sampler,
                screen,
            );
            let (placement, dark) = match placement {
                Ok(Some((placement, dark))) => (Some(placement), dark),
                Ok(None) => (None, entry.dark),
                Err(error) => {
                    report_error(bar, &error);
                    (None, entry.dark)
                }
            };
            entry.dark = dark;

            if placement == current && placement.is_some() {
                continue;
            }

            entry.surface.set_card(None);
            entry.painted = None;
            if let Some(placement) = placement.filter(|_| self.renderer.is_some()) {
                let label = self
                    .model
                    .as_ref()
                    .expect("widget model")
                    .accessible_label();
                match Card::create(
                    &self.class,
                    bar,
                    screen,
                    placement,
                    &self.app,
                    self.main,
                    label,
                ) {
                    Ok(card) => entry.surface.set_card(Some(card)),
                    Err(error) => report_error(bar, &error),
                }
            }
        }
    }

    fn ensure_graphics_and_automation(&mut self) -> Result<(), String> {
        if self.automation.is_none() {
            self.automation = ShellAutomation::new().ok();
        }
        if self.renderer.is_none() {
            self.renderer =
                Some(Renderer::new().map_err(|error| format!("Direct2D setup failed: {error}"))?);
        }
        Ok(())
    }

    fn paint(&mut self) {
        let model = self.model.as_ref().expect("widget model");
        let intensity = self.pulse.intensity();
        let steady = model.is_steady();
        let wash = model
            .wash_base()
            .mix(model.wash_highlight(), intensity as f32);
        let Some(screen) = self.screen.as_ref().map(|screen| screen.handle) else {
            return;
        };
        let renderer = &mut self.renderer;
        self.entries.retain_mut(|entry| {
            let theme = Theme {
                dark: entry.dark,
                contrast: self.contrast,
            };
            let bar = entry.surface.bar;
            let color = wash.premultiplied_bgra(theme.wash_alpha(intensity, steady) as f32);
            if let Err(error) = entry.surface.paint_wash(screen, color) {
                report_error(bar, &error);
                return false;
            }

            let stamp = (self.revision, theme);
            if entry.painted == Some(stamp) {
                return true;
            }
            if let Some(card) = entry.surface.card_mut() {
                let rect = card.placement.widget;
                let scale = bar.dpi as f32 / 96.0;
                let metrics =
                    layout::widget_metrics(rect.width(), rect.height(), scale, model.is_idle());
                let Some(active) = renderer.as_mut() else {
                    entry.surface.set_card(None);
                    return true;
                };
                if let Err(error) = active.render_into(&metrics, model, &theme, card.bytes_mut()) {
                    report_error(bar, &format!("render failed: {error}"));
                    // Retry setup at the next discovery pass after a device loss.
                    *renderer = None;
                    entry.surface.set_card(None);
                } else if let Err(error) = card.present(screen, model.accessible_label()) {
                    report_error(bar, &error);
                    entry.surface.set_card(None);
                } else {
                    entry.painted = Some(stamp);
                }
            }
            true
        });
        if self.entries.is_empty() {
            self.discard_display_resources();
        }
    }

    fn discard_display_resources(&mut self) {
        // Layered HWNDs and their compatible DCs are tied to the display
        // format. Drop them before releasing the screen DC.
        self.entries.clear();
        self.sampler = ScreenSampler::default();
        self.screen = None;
    }
}

fn checked_placement(
    bar: Taskbar,
    idle: bool,
    current: Option<WidgetPlacement>,
    automation: Option<&ShellAutomation>,
    sampler: &mut ScreenSampler,
    screen: HDC,
) -> Result<Option<(WidgetPlacement, bool)>, String> {
    if bar.rect.width() < bar.rect.height() {
        return Ok(None);
    }
    let mut children = discovery::shell_children(bar);
    if children.has_composition_hosts() {
        let native_bounds = children.occupied.len();
        automation
            .ok_or("Shell UI Automation unavailable")?
            .add_controls(&mut children)
            .map_err(|error| format!("Shell UI Automation query failed: {error}"))?;
        if children.occupied.len() == native_bounds {
            return Ok(None);
        }
    }
    let pixels = sampler.capture(screen, bar.rect)?;

    // A retained slot still needs current control bounds and clear pixels.
    // The visible margin can be sampled even when GDI includes our own card.
    if let Some(placement) = current {
        let width = layout::scale(layout::widget_width_96(idle), bar.dpi);
        if placement.widget.width() == width
            && bar.rect.contains(placement.guard)
            && placement.is_clear_of(&children.occupied)
            && pixels.is_blank(placement.guard, Some(placement.widget))
        {
            return Ok(Some((
                placement,
                pixels.reference_rgb(placement.guard).is_dark(),
            )));
        }
    }
    let placement = layout::find_placement(bar.rect, &children.occupied, idle, bar.dpi, |guard| {
        pixels.is_blank(guard, None)
    });
    Ok(placement.map(|placement| (placement, pixels.reference_rgb(placement.guard).is_dark())))
}

fn report_error(bar: Taskbar, error: &str) {
    eprintln!(
        "[taskbar] monitor at ({}, {}): {error}",
        bar.monitor.left, bar.monitor.top
    );
}

fn pump_messages(color_depth: Option<usize>) -> bool {
    let mut message = MSG::default();
    let mut format_changed = false;
    unsafe {
        while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
            // Windows posts WM_DISPLAYCHANGE to child windows. A resolution
            // change at the same depth can use ordinary bar reconciliation.
            if message.message == WM_DISPLAYCHANGE
                && message.wParam.0 != 0
                && color_depth.is_some_and(|depth| depth != message.wParam.0)
            {
                format_changed = true;
            }
            let _ = TranslateMessage(&message);
            DispatchMessageW(&message);
        }
    }
    format_changed
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::taskbar::payload::TaskbarWidgetPayload;
    use windows::Win32::Foundation::{LPARAM, WPARAM};
    use windows::Win32::UI::WindowsAndMessaging::PostMessageW;

    #[test]
    fn display_messages_invalidate_only_a_changed_color_depth() {
        let post_depth = |depth| unsafe {
            PostMessageW(None, WM_DISPLAYCHANGE, WPARAM(depth), LPARAM(0)).unwrap();
        };
        post_depth(32);
        assert!(!pump_messages(Some(32)));

        // Even a change back to the original depth invalidates old layers.
        post_depth(16);
        post_depth(32);
        assert!(pump_messages(Some(32)));
        assert!(!pump_messages(Some(32)));
    }

    #[test]
    fn disconnected_worker_rejects_ipc_update() {
        let (sender, receiver) = channel();
        drop(receiver);
        let controller = Controller {
            sender: Mutex::new(Some(sender)),
            worker: Mutex::new(None),
        };
        let payload: TaskbarWidgetPayload =
            serde_json::from_str(r#"{"state":"idle","seconds":0}"#).unwrap();
        assert_eq!(
            controller.apply(payload.sanitize()),
            Err("Taskbar widget worker disconnected".into())
        );
    }

    #[test]
    #[ignore = "requires a visible Explorer desktop and unoccupied taskbar slots"]
    fn probe_live_taskbar_slots() {
        let _dpi = DpiScope::enter(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2).unwrap();
        let _com = ComApartment::initialize().unwrap();
        let automation = ShellAutomation::new().unwrap();
        let screen = ScreenDc::acquire().unwrap();
        let mut sampler = ScreenSampler::default();
        let bars = discovery::enumerate_taskbars();
        assert!(!bars.is_empty(), "no eligible Explorer taskbars found");
        for bar in bars {
            let mut children = discovery::shell_children(bar);
            let native = children.occupied.len();
            automation.add_controls(&mut children).unwrap();
            let accessible = children.occupied.len() - native;
            println!("{bar:?}: composition hosts={}, native bounds={native}, actionable UIA bounds={accessible}",
                children.composition_host_count());
            if children.has_composition_hosts() {
                assert!(
                    accessible > 0,
                    "composition host has no actionable descendants"
                );
            }
            let (slot, _) = checked_placement(
                bar,
                false,
                None,
                Some(&automation),
                &mut sampler,
                screen.handle,
            )
            .unwrap()
            .expect("UIA and pixel-verified active widget slot");
            assert!(bar.rect.contains(slot.guard));
            assert!(slot.is_clear_of(&children.occupied));
            let retained = checked_placement(
                bar,
                false,
                Some(slot),
                Some(&automation),
                &mut sampler,
                screen.handle,
            )
            .unwrap()
            .expect("retained slot remains clear");
            assert_eq!(retained.0, slot);
            println!("  verified {slot:?}");
        }
    }
}
