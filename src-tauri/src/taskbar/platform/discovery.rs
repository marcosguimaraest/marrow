//! Explorer taskbar discovery and live shell control bounds.

use std::mem::size_of;

use windows::core::{w, BOOL, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM, RECT};
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONULL,
};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED,
};
use windows::Win32::UI::Accessibility::*;
use windows::Win32::UI::HiDpi::{
    AreDpiAwarenessContextsEqual, GetAwarenessFromDpiAwarenessContext, GetDpiForWindow,
    GetWindowDpiAwarenessContext, SetThreadDpiAwarenessContext, DPI_AWARENESS_CONTEXT,
    DPI_AWARENESS_PER_MONITOR_AWARE,
};
use windows::Win32::UI::Shell::{
    SHAppBarMessage, ABE_BOTTOM, ABE_LEFT, ABE_RIGHT, ABE_TOP, ABM_GETAUTOHIDEBAREX, ABM_GETSTATE,
    ABS_AUTOHIDE, APPBARDATA,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumChildWindows, FindWindowExW, GetClassNameW, GetForegroundWindow, GetShellWindow,
    GetWindowInfo, GetWindowRect, GetWindowThreadProcessId, IsWindowVisible, WINDOWINFO,
};

use super::super::layout::BarRect;

const PRIMARY_CLASS: PCWSTR = w!("Shell_TrayWnd");
const SECONDARY_CLASS: PCWSTR = w!("Shell_SecondaryTrayWnd");
const COMPOSITION_HOST: &str = "Windows.UI.Composition.DesktopWindowContentBridge";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Taskbar {
    pub hwnd: HWND,
    pub rect: BarRect,
    pub monitor: BarRect,
    pub dpi: u32,
    pid: u32,
    context: DPI_AWARENESS_CONTEXT,
}

impl Taskbar {
    pub fn enter_creation_context(&self) -> Result<DpiScope, String> {
        unsafe {
            if shell_pid() != Some(self.pid)
                || process_id(self.hwnd) != Some(self.pid)
                || client_rect(self.hwnd) != Some(self.rect)
                || GetDpiForWindow(self.hwnd) != self.dpi
                || !AreDpiAwarenessContextsEqual(
                    GetWindowDpiAwarenessContext(self.hwnd),
                    self.context,
                )
                .as_bool()
            {
                return Err("Explorer taskbar changed before child creation".into());
            }
        }
        DpiScope::enter(self.context)
    }

    fn autohide(&self) -> bool {
        [ABE_BOTTOM, ABE_TOP, ABE_LEFT, ABE_RIGHT]
            .into_iter()
            .any(|edge| {
                let mut data = APPBARDATA {
                    cbSize: size_of::<APPBARDATA>() as u32,
                    uEdge: edge,
                    rc: RECT {
                        left: self.monitor.left,
                        top: self.monitor.top,
                        right: self.monitor.right,
                        bottom: self.monitor.bottom,
                    },
                    ..Default::default()
                };
                unsafe { SHAppBarMessage(ABM_GETAUTOHIDEBAREX, &mut data) == self.hwnd.0 as usize }
            })
    }
}

/// Restore the worker's physical-coordinate context after creating an HWND
/// with the exact context of its Explorer parent.
pub struct DpiScope(DPI_AWARENESS_CONTEXT);

impl DpiScope {
    pub fn enter(context: DPI_AWARENESS_CONTEXT) -> Result<Self, String> {
        let previous = unsafe { SetThreadDpiAwarenessContext(context) };
        if previous.0.is_null() {
            return Err("SetThreadDpiAwarenessContext failed".into());
        }
        Ok(Self(previous))
    }
}

impl Drop for DpiScope {
    fn drop(&mut self) {
        unsafe { SetThreadDpiAwarenessContext(self.0) };
    }
}

fn process_id(hwnd: HWND) -> Option<u32> {
    let mut pid = 0;
    let thread = unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
    (thread != 0 && pid != 0).then_some(pid)
}

fn shell_pid() -> Option<u32> {
    process_id(unsafe { GetShellWindow() })
}

pub fn enumerate_taskbars() -> Vec<Taskbar> {
    let Some(pid) = shell_pid() else {
        return Vec::new();
    };

    let mut bars = Vec::new();
    let auto_hide = shell_autohide();
    for (class, primary) in [(PRIMARY_CLASS, true), (SECONDARY_CLASS, false)] {
        let mut after = HWND::default();
        while let Ok(hwnd) = unsafe { FindWindowExW(None, Some(after), class, PCWSTR::null()) } {
            if hwnd == after || hwnd.is_invalid() {
                break;
            }
            after = hwnd;
            if let Some(bar) = taskbar(hwnd, pid, primary, auto_hide) {
                bars.push(bar);
            }
        }
    }
    bars
}

fn taskbar(hwnd: HWND, pid: u32, primary: bool, shell_autohide: bool) -> Option<Taskbar> {
    if process_id(hwnd) != Some(pid) || !unsafe { IsWindowVisible(hwnd).as_bool() } {
        return None;
    }

    let context = unsafe { GetWindowDpiAwarenessContext(hwnd) };
    // Other awareness modes virtualize physical geometry. Leave those bars
    // alone rather than creating a mixed-awareness cross-process child.
    if unsafe { GetAwarenessFromDpiAwarenessContext(context) } != DPI_AWARENESS_PER_MONITOR_AWARE {
        return None;
    }

    let rect = client_rect(hwnd)?;
    let info = monitor_info(hwnd)?;
    let monitor = bar_rect(info.rcMonitor);
    let dpi = unsafe { GetDpiForWindow(hwnd) };
    if dpi == 0 || rect.width() == 0 || rect.height() == 0 || !monitor.contains(rect) {
        return None;
    }
    // Explorer does not always register its own auto-hide bars via AppBar.
    // On a secondary monitor, check that it has released its work-area inset.
    if shell_autohide && (primary || bar_rect(info.rcWork).intersects(&rect)) {
        return None;
    }

    let bar = Taskbar {
        hwnd,
        rect,
        monitor,
        dpi,
        pid,
        context,
    };
    (!bar.autohide()).then_some(bar)
}

fn shell_autohide() -> bool {
    let mut data = APPBARDATA {
        cbSize: size_of::<APPBARDATA>() as u32,
        ..Default::default()
    };
    let state = unsafe { SHAppBarMessage(ABM_GETSTATE, &mut data) };
    state as u32 & ABS_AUTOHIDE != 0
}

fn client_rect(hwnd: HWND) -> Option<BarRect> {
    let mut info = WINDOWINFO {
        cbSize: size_of::<WINDOWINFO>() as u32,
        ..Default::default()
    };
    unsafe { GetWindowInfo(hwnd, &mut info).ok()? };
    Some(bar_rect(info.rcClient))
}

fn monitor_info(hwnd: HWND) -> Option<MONITORINFO> {
    let monitor = unsafe { MonitorFromWindow(hwnd, MONITOR_DEFAULTTONULL) };
    let mut info = MONITORINFO {
        cbSize: size_of::<MONITORINFO>() as u32,
        ..Default::default()
    };
    if monitor.is_invalid() || !unsafe { GetMonitorInfoW(monitor, &mut info).as_bool() } {
        return None;
    }
    Some(info)
}

/// Get the foreground frame once, so both taskbars use the same snapshot.
/// DWM excludes the invisible resize border of an ordinary maximized window.
pub fn foreground_frame() -> Option<BarRect> {
    let hwnd = unsafe { GetForegroundWindow() };
    if hwnd.is_invalid() || process_id(hwnd) == shell_pid() {
        return None;
    }

    let mut rect = RECT::default();
    let bounds = unsafe {
        DwmGetWindowAttribute(
            hwnd,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            (&mut rect as *mut RECT).cast(),
            size_of::<RECT>() as u32,
        )
    };
    if bounds.is_err() {
        unsafe { GetWindowRect(hwnd, &mut rect).ok()? };
    }
    Some(bar_rect(rect))
}

fn bar_rect(rect: RECT) -> BarRect {
    BarRect::new(rect.left, rect.top, rect.right, rect.bottom)
}

fn intersect(a: BarRect, b: BarRect) -> Option<BarRect> {
    let rect = BarRect::new(
        a.left.max(b.left),
        a.top.max(b.top),
        a.right.min(b.right),
        a.bottom.min(b.bottom),
    );
    (rect.width() > 0 && rect.height() > 0).then_some(rect)
}

pub struct ShellChildren {
    bar: Taskbar,
    pub occupied: Vec<BarRect>,
    hosts: Vec<HWND>,
}

impl ShellChildren {
    pub fn has_composition_hosts(&self) -> bool {
        !self.hosts.is_empty()
    }

    #[cfg(test)]
    pub fn composition_host_count(&self) -> usize {
        self.hosts.len()
    }
}

pub fn shell_children(bar: Taskbar) -> ShellChildren {
    let mut children = ShellChildren {
        bar,
        occupied: Vec::new(),
        hosts: Vec::new(),
    };
    unsafe {
        let _ = EnumChildWindows(
            Some(bar.hwnd),
            Some(collect_child),
            LPARAM((&mut children as *mut ShellChildren) as isize),
        );
    }
    children
}

unsafe extern "system" fn collect_child(hwnd: HWND, param: LPARAM) -> BOOL {
    let children = &mut *(param.0 as *mut ShellChildren);
    // Ignore Marrow windows and any other non-shell child windows.
    if process_id(hwnd) != Some(children.bar.pid) || !IsWindowVisible(hwnd).as_bool() {
        return BOOL(1);
    }
    let mut rect = RECT::default();
    if GetWindowRect(hwnd, &mut rect).is_err() {
        return BOOL(1);
    }
    let Some(rect) = intersect(children.bar.rect, bar_rect(rect)) else {
        return BOOL(1);
    };
    let mut name = [0u16; 128];
    let len = GetClassNameW(hwnd, &mut name).max(0) as usize;
    if name[..len]
        .iter()
        .copied()
        .eq(COMPOSITION_HOST.encode_utf16())
    {
        // The full-bar XAML host is a container. Query its actual buttons
        // through UIA without traversing Marrow's sibling HWNDs.
        children.hosts.push(hwnd);
    } else {
        children.occupied.push(rect);
    }
    BOOL(1)
}

pub struct ComApartment;

impl ComApartment {
    pub fn initialize() -> windows::core::Result<Self> {
        unsafe { CoInitializeEx(None, COINIT_MULTITHREADED).ok()? };
        Ok(Self)
    }
}

impl Drop for ComApartment {
    fn drop(&mut self) {
        unsafe { CoUninitialize() };
    }
}

pub struct ShellAutomation {
    automation: IUIAutomation2,
    cache: IUIAutomationCacheRequest,
    condition: IUIAutomationCondition,
}

impl ShellAutomation {
    pub fn new() -> windows::core::Result<Self> {
        unsafe {
            let automation: IUIAutomation2 =
                CoCreateInstance(&CUIAutomation8, None, CLSCTX_INPROC_SERVER)?;
            automation.SetConnectionTimeout(300)?;
            automation.SetTransactionTimeout(300)?;
            let cache = automation.CreateCacheRequest()?;
            cache.SetAutomationElementMode(AutomationElementMode_None)?;
            for property in [
                UIA_BoundingRectanglePropertyId,
                UIA_IsOffscreenPropertyId,
                UIA_ControlTypePropertyId,
                UIA_IsKeyboardFocusablePropertyId,
                UIA_IsInvokePatternAvailablePropertyId,
                UIA_IsSelectionItemPatternAvailablePropertyId,
                UIA_IsTogglePatternAvailablePropertyId,
            ] {
                cache.AddProperty(property)?;
            }
            let condition = automation.CreateTrueCondition()?;
            Ok(Self {
                automation,
                cache,
                condition,
            })
        }
    }

    pub fn add_controls(&self, children: &mut ShellChildren) -> windows::core::Result<()> {
        for &host in &children.hosts {
            unsafe {
                let root = self.automation.ElementFromHandle(host)?;
                let elements =
                    root.FindAllBuildCache(TreeScope_Descendants, &self.condition, &self.cache)?;
                for index in 0..elements.Length()? {
                    let element = elements.GetElement(index)?;
                    if let Some(rect) = actionable_bounds(&element, children.bar.rect)? {
                        children.occupied.push(rect);
                    }
                }
            }
        }
        Ok(())
    }
}

unsafe fn actionable_bounds(
    element: &IUIAutomationElement,
    bar: BarRect,
) -> windows::core::Result<Option<BarRect>> {
    if element.CachedIsOffscreen()?.as_bool() {
        return Ok(None);
    }
    let Some(rect) = intersect(bar, bar_rect(element.CachedBoundingRectangle()?)) else {
        return Ok(None);
    };
    let direct = [
        UIA_ButtonControlTypeId,
        UIA_SplitButtonControlTypeId,
        UIA_CheckBoxControlTypeId,
        UIA_RadioButtonControlTypeId,
        UIA_EditControlTypeId,
        UIA_ListItemControlTypeId,
        UIA_MenuItemControlTypeId,
        UIA_HyperlinkControlTypeId,
        UIA_TabItemControlTypeId,
        UIA_SliderControlTypeId,
    ]
    .contains(&element.CachedControlType()?);
    if direct || element.CachedIsKeyboardFocusable()?.as_bool() {
        return Ok(Some(rect));
    }
    for property in [
        UIA_IsInvokePatternAvailablePropertyId,
        UIA_IsSelectionItemPatternAvailablePropertyId,
        UIA_IsTogglePatternAvailablePropertyId,
    ] {
        let available = element.GetCachedPropertyValue(property)?;
        if bool::try_from(&available).unwrap_or(false) {
            return Ok(Some(rect));
        }
    }
    Ok(None)
}
