//! App-owned layered children of a verified Explorer taskbar.

use tauri::AppHandle;
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{
    GetLastError, SetLastError, COLORREF, ERROR_SUCCESS, HINSTANCE, HWND, LPARAM, LRESULT, POINT,
    RECT, SIZE, WPARAM,
};
use windows::Win32::Graphics::Gdi::{
    ScreenToClient, AC_SRC_ALPHA, AC_SRC_OVER, BLENDFUNCTION, HDC,
};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Accessibility::UiaRootObjectId;
use windows::Win32::UI::Input::KeyboardAndMouse::{GetCapture, ReleaseCapture, SetCapture};
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyWindow, GetClientRect, GetTopWindow, GetWindow,
    GetWindowLongPtrW, IsIconic, IsWindow, RegisterClassExW, SetWindowLongPtrW, SetWindowPos,
    UnregisterClassW, UpdateLayeredWindow, GWLP_USERDATA, GWL_STYLE, GW_HWNDNEXT, HTCLIENT,
    HTTRANSPARENT, HWND_TOP, MA_NOACTIVATE, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_SHOWWINDOW,
    ULW_ALPHA, WM_ERASEBKGND, WM_GETOBJECT, WM_LBUTTONDBLCLK, WM_LBUTTONDOWN, WM_LBUTTONUP,
    WM_MOUSEACTIVATE, WM_NCDESTROY, WM_NCHITTEST, WNDCLASSEXW, WS_CHILD, WS_CLIPSIBLINGS,
    WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_NOPARENTNOTIFY, WS_EX_TRANSPARENT, WS_VISIBLE,
};

use super::super::layout::{BarRect, WidgetPlacement};
use super::accessibility::{Accessibility, RESTORE_MESSAGE};
use super::discovery::Taskbar;
use super::pixels::Bitmap;

const CLASS_NAME: PCWSTR = w!("MarrowTaskbarWidget");

struct CardContext {
    access: Accessibility,
    app: AppHandle,
    main: isize,
}

pub struct WindowClass(HINSTANCE);

impl WindowClass {
    pub fn register() -> Result<Self, String> {
        let module = unsafe { GetModuleHandleW(None) }
            .map_err(|error| format!("GetModuleHandleW failed: {error}"))?;
        let instance = HINSTANCE(module.0);
        let class = WNDCLASSEXW {
            cbSize: std::mem::size_of::<WNDCLASSEXW>() as u32,
            lpfnWndProc: Some(window_proc),
            hInstance: instance,
            lpszClassName: CLASS_NAME,
            ..Default::default()
        };
        if unsafe { RegisterClassExW(&class) } == 0 {
            return Err(format!(
                "RegisterClassExW failed: {}",
                std::io::Error::last_os_error()
            ));
        }
        Ok(Self(instance))
    }
}

impl Drop for WindowClass {
    fn drop(&mut self) {
        unsafe {
            let _ = UnregisterClassW(CLASS_NAME, Some(self.0));
        }
    }
}

struct Layer {
    hwnd: HWND,
    bitmap: Bitmap,
    shown: bool,
}

impl Layer {
    fn create(
        class: &WindowClass,
        bar: Taskbar,
        screen: HDC,
        rect: BarRect,
        transparent: bool,
    ) -> Result<Self, String> {
        let bitmap = Bitmap::new(screen, rect.width(), rect.height())?;
        let mut style = WS_EX_LAYERED | WS_EX_NOACTIVATE | WS_EX_NOPARENTNOTIFY;
        if transparent {
            style |= WS_EX_TRANSPARENT;
        }
        let _dpi = bar.enter_creation_context()?;
        let mut point = POINT {
            x: rect.left,
            y: rect.top,
        };
        if !unsafe { ScreenToClient(bar.hwnd, &mut point).as_bool() } {
            return Err("ScreenToClient failed".into());
        }
        let hwnd = unsafe {
            CreateWindowExW(
                style,
                CLASS_NAME,
                PCWSTR::null(),
                WS_CHILD | WS_CLIPSIBLINGS,
                point.x,
                point.y,
                rect.width(),
                rect.height(),
                Some(bar.hwnd),
                None,
                Some(class.0),
                None,
            )
        }
        .map_err(|error| format!("CreateWindowExW failed: {error}"))?;
        Ok(Self {
            hwnd,
            bitmap,
            shown: false,
        })
    }

    fn present(&mut self, screen: HDC) -> Result<(), String> {
        let (cx, cy) = self.bitmap.size;
        let blend = BLENDFUNCTION {
            BlendOp: AC_SRC_OVER as u8,
            BlendFlags: 0,
            SourceConstantAlpha: 255,
            AlphaFormat: AC_SRC_ALPHA as u8,
        };
        unsafe {
            UpdateLayeredWindow(
                self.hwnd,
                Some(screen),
                None,
                Some(&SIZE { cx, cy }),
                Some(self.bitmap.dc),
                Some(&POINT::default()),
                COLORREF(0),
                Some(&blend),
                ULW_ALPHA,
            )
        }
        .map_err(|error| format!("UpdateLayeredWindow failed: {error}"))?;
        if !self.shown {
            self.raise()?;
            self.shown = true;
        }
        Ok(())
    }

    fn raise(&self) -> Result<(), String> {
        unsafe {
            SetWindowPos(
                self.hwnd,
                Some(HWND_TOP),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW,
            )
        }
        .map_err(|error| format!("SetWindowPos failed: {error}"))
    }

    fn still_exists(&self) -> bool {
        unsafe { IsWindow(Some(self.hwnd)).as_bool() }
    }
}

impl Drop for Layer {
    fn drop(&mut self) {
        unsafe {
            let _ = DestroyWindow(self.hwnd);
        }
    }
}

/// A wash remains available independently of its optional, interactive card.
pub struct Surface {
    pub bar: Taskbar,
    card: Option<Card>,
    wash: Layer,
    color: Option<[u8; 4]>,
}

impl Surface {
    pub fn create(class: &WindowClass, bar: Taskbar, screen: HDC) -> Result<Self, String> {
        Ok(Self {
            bar,
            card: None,
            wash: Layer::create(class, bar, screen, bar.rect, true)?,
            color: None,
        })
    }

    pub fn card(&self) -> Option<&Card> {
        self.card.as_ref().filter(|card| card.layer.still_exists())
    }

    pub fn card_mut(&mut self) -> Option<&mut Card> {
        self.card.as_mut()
    }

    pub fn set_card(&mut self, card: Option<Card>) {
        self.card = card;
    }

    pub fn still_exists(&self) -> bool {
        self.wash.still_exists()
    }

    pub fn repair_stacking(&self) -> Result<(), String> {
        if !self.wash.shown {
            return Ok(());
        }
        let card = self
            .card()
            .filter(|card| card.layer.shown)
            .map(|card| card.layer.hwnd);
        repair_sibling_order(self.bar.hwnd, self.wash.hwnd, card)
    }

    pub fn paint_wash(&mut self, screen: HDC, color: [u8; 4]) -> Result<(), String> {
        if self.color == Some(color) {
            return Ok(());
        }
        for pixel in self.wash.bitmap.bytes_mut().chunks_exact_mut(4) {
            pixel.copy_from_slice(&color);
        }
        self.wash.present(screen)?;
        self.color = Some(color);
        Ok(())
    }
}

pub struct Card {
    layer: Layer,
    pub placement: WidgetPlacement,
}

impl Card {
    pub fn create(
        class: &WindowClass,
        bar: Taskbar,
        screen: HDC,
        placement: WidgetPlacement,
        app: &AppHandle,
        main: isize,
        label: String,
    ) -> Result<Self, String> {
        let layer = Layer::create(class, bar, screen, placement.widget, false)?;
        let context = Box::new(CardContext {
            app: app.clone(),
            main,
            access: Accessibility::new(layer.hwnd, label),
        });
        let raw = Box::into_raw(context);
        unsafe {
            SetLastError(ERROR_SUCCESS);
            let previous = SetWindowLongPtrW(layer.hwnd, GWLP_USERDATA, raw as isize);
            if previous == 0 && GetLastError() != ERROR_SUCCESS {
                drop(Box::from_raw(raw));
                return Err(format!(
                    "SetWindowLongPtrW failed: {}",
                    std::io::Error::last_os_error()
                ));
            }
        }
        Ok(Self { layer, placement })
    }

    pub fn bytes_mut(&mut self) -> &mut [u8] {
        self.layer.bitmap.bytes_mut()
    }

    pub fn present(&mut self, screen: HDC, label: String) -> Result<(), String> {
        self.layer.present(screen)?;
        let raw = unsafe { card_context(self.layer.hwnd) };
        if !raw.is_null() {
            unsafe { (*raw).access.set_name(label) };
        }
        Ok(())
    }
}

fn repair_sibling_order(parent: HWND, wash: HWND, card: Option<HWND>) -> Result<(), String> {
    let place_after = |hwnd, after| unsafe {
        SetWindowPos(
            hwnd,
            Some(after),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW,
        )
        .map_err(|error| format!("SetWindowPos failed: {error}"))
    };
    // Check the child's own visibility bit so a hidden parent doesn't trigger
    // redundant attempts to show the same children on every frame.
    let needs_show =
        |hwnd| unsafe { GetWindowLongPtrW(hwnd, GWL_STYLE) as u32 & WS_VISIBLE.0 == 0 };
    let top = unsafe { GetTopWindow(Some(parent)).ok() };
    if let Some(card) = card {
        // Raise the card first and place the wash directly behind it. This
        // keeps the card above the wash even between the two Win32 calls.
        if top != Some(card) || needs_show(card) {
            place_after(card, HWND_TOP)?;
        }
        if unsafe { GetWindow(card, GW_HWNDNEXT).ok() } != Some(wash) || needs_show(wash) {
            place_after(wash, card)?;
        }
    } else if top != Some(wash) || needs_show(wash) {
        place_after(wash, HWND_TOP)?;
    }
    Ok(())
}

unsafe fn card_context(hwnd: HWND) -> *mut CardContext {
    GetWindowLongPtrW(hwnd, GWLP_USERDATA) as *mut CardContext
}

fn request_restore(context: &CardContext) {
    if !unsafe { IsIconic(HWND(context.main as _)).as_bool() } {
        return;
    }
    let app = context.app.clone();
    let main = context.main;
    // This posts to Tauri's event loop. Never wait for the GUI thread, which
    // may already be joining this worker during process shutdown.
    let _ = context.app.run_on_main_thread(move || {
        if unsafe { IsIconic(HWND(main as _)).as_bool() } {
            crate::restore_main_window(&app);
        }
    });
}

unsafe extern "system" fn window_proc(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    let raw = card_context(hwnd);
    match message {
        WM_ERASEBKGND => return LRESULT(1),
        WM_MOUSEACTIVATE => return LRESULT(MA_NOACTIVATE as isize),
        WM_NCHITTEST => {
            let hit = if raw.is_null() {
                HTTRANSPARENT
            } else {
                HTCLIENT as i32
            };
            return LRESULT(hit as isize);
        }
        WM_NCDESTROY if !raw.is_null() => {
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, 0);
            let context = Box::from_raw(raw);
            context.access.disconnect(hwnd);
        }
        WM_GETOBJECT if !raw.is_null() && lparam.0 as i32 == UiaRootObjectId => {
            return (*raw).access.respond(hwnd, wparam, lparam);
        }
        WM_LBUTTONDOWN | WM_LBUTTONDBLCLK if !raw.is_null() => {
            SetCapture(hwnd);
            return LRESULT(0);
        }
        WM_LBUTTONUP if !raw.is_null() && GetCapture() == hwnd => {
            let _ = ReleaseCapture();
            let x = lparam.0 as i16 as i32;
            let y = (lparam.0 >> 16) as i16 as i32;
            let mut rect = RECT::default();
            if GetClientRect(hwnd, &mut rect).is_ok()
                && (rect.left..rect.right).contains(&x)
                && (rect.top..rect.bottom).contains(&y)
            {
                // Releasing capture can dispatch messages before returning.
                if let Some(context) = card_context(hwnd).as_ref() {
                    request_restore(context);
                }
            }
            return LRESULT(0);
        }
        RESTORE_MESSAGE if !raw.is_null() => {
            if let Some(context) = raw.as_ref() {
                request_restore(context);
            }
            return LRESULT(0);
        }
        _ => {}
    }
    DefWindowProcW(hwnd, message, wparam, lparam)
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows::Win32::UI::WindowsAndMessaging::{WINDOW_EX_STYLE, WS_POPUP};

    #[test]
    fn restores_the_card_and_wash_above_a_restacked_sibling() {
        struct TestWindow(HWND);
        impl TestWindow {
            fn new(parent: Option<HWND>) -> Self {
                Self(unsafe {
                    CreateWindowExW(
                        WINDOW_EX_STYLE(0),
                        w!("STATIC"),
                        PCWSTR::null(),
                        if parent.is_some() { WS_CHILD } else { WS_POPUP },
                        0,
                        0,
                        1,
                        1,
                        parent,
                        None,
                        None,
                        None,
                    )
                    .unwrap()
                })
            }
        }
        impl Drop for TestWindow {
            fn drop(&mut self) {
                let _ = unsafe { DestroyWindow(self.0) };
            }
        }

        let parent = TestWindow::new(None);
        let wash = TestWindow::new(Some(parent.0));
        let card = TestWindow::new(Some(parent.0));
        let sibling = TestWindow::new(Some(parent.0));
        unsafe {
            SetWindowPos(
                sibling.0,
                Some(HWND_TOP),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
            )
            .unwrap();
            assert_eq!(GetTopWindow(Some(parent.0)).unwrap(), sibling.0);
        }
        repair_sibling_order(parent.0, wash.0, Some(card.0)).unwrap();
        unsafe {
            assert_eq!(GetTopWindow(Some(parent.0)).unwrap(), card.0);
            assert_eq!(GetWindow(card.0, GW_HWNDNEXT).unwrap(), wash.0);
            assert_eq!(GetWindow(wash.0, GW_HWNDNEXT).unwrap(), sibling.0);
            assert_ne!(
                GetWindowLongPtrW(card.0, GWL_STYLE) as u32 & WS_VISIBLE.0,
                0
            );
            assert_ne!(
                GetWindowLongPtrW(wash.0, GWL_STYLE) as u32 & WS_VISIBLE.0,
                0
            );
        }
        drop(card);
        repair_sibling_order(parent.0, wash.0, None).unwrap();
        assert_eq!(unsafe { GetTopWindow(Some(parent.0)).unwrap() }, wash.0);
    }
}
