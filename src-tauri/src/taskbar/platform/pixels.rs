//! Premultiplied BGRA buffers for layered HWNDs and taskbar pixel sampling.

use std::ffi::c_void;
use std::mem::size_of;
use std::ptr::NonNull;

use windows::Win32::Graphics::Gdi::{
    BitBlt, CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GdiFlush, GetDC,
    GetDeviceCaps, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BITSPIXEL, BI_RGB,
    DIB_RGB_COLORS, HBITMAP, HDC, HGDIOBJ, PLANES, SRCCOPY,
};

use super::super::color::Rgb;
use super::super::layout::BarRect;

pub struct ScreenDc {
    pub handle: HDC,
    pub color_depth: usize,
}

impl ScreenDc {
    pub fn acquire() -> Result<Self, String> {
        let dc = unsafe { GetDC(None) };
        if dc.is_invalid() {
            return Err("GetDC failed".into());
        }
        let color_depth =
            unsafe { GetDeviceCaps(Some(dc), BITSPIXEL) * GetDeviceCaps(Some(dc), PLANES) }
                as usize;
        Ok(Self {
            handle: dc,
            color_depth,
        })
    }
}

impl Drop for ScreenDc {
    fn drop(&mut self) {
        unsafe { ReleaseDC(None, self.handle) };
    }
}

/// A top-down DIB with its own compatible DC. A resize creates a complete
/// replacement before releasing any of the old bitmap's resources.
pub struct Bitmap {
    pub dc: HDC,
    pub size: (i32, i32),
    handle: HBITMAP,
    original: HGDIOBJ,
    bytes: NonNull<u8>,
    len: usize,
}

impl Bitmap {
    pub fn new(screen: HDC, width: i32, height: i32) -> Result<Self, String> {
        let len = (width as usize)
            .checked_mul(height as usize)
            .and_then(|pixels| pixels.checked_mul(4))
            .filter(|&bytes| bytes <= isize::MAX as usize)
            .ok_or("Invalid DIB size")?;
        if width <= 0 || height <= 0 {
            return Err("Invalid DIB dimensions".into());
        }
        unsafe {
            let dc = CreateCompatibleDC(Some(screen));
            if dc.is_invalid() {
                return Err("CreateCompatibleDC failed".into());
            }
            let info = BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: width,
                    biHeight: -height,
                    biPlanes: 1,
                    biBitCount: 32,
                    biCompression: BI_RGB.0,
                    ..Default::default()
                },
                ..Default::default()
            };
            let mut bits: *mut c_void = std::ptr::null_mut();
            let handle = match CreateDIBSection(Some(dc), &info, DIB_RGB_COLORS, &mut bits, None, 0)
            {
                Ok(handle) => handle,
                Err(error) => {
                    let _ = DeleteDC(dc);
                    return Err(format!("CreateDIBSection failed: {error}"));
                }
            };
            let Some(bytes) = NonNull::new(bits.cast::<u8>()) else {
                let _ = DeleteObject(handle.into());
                let _ = DeleteDC(dc);
                return Err("CreateDIBSection returned no pixels".into());
            };
            let original = SelectObject(dc, handle.into());
            if original.is_invalid() || original.0 as isize == -1 {
                let _ = DeleteObject(handle.into());
                let _ = DeleteDC(dc);
                return Err("SelectObject failed".into());
            }
            Ok(Self {
                dc,
                size: (width, height),
                handle,
                original,
                bytes,
                len,
            })
        }
    }

    pub fn bytes_mut(&mut self) -> &mut [u8] {
        unsafe { std::slice::from_raw_parts_mut(self.bytes.as_ptr(), self.len) }
    }

    fn pixel(&self, x: i32, y: i32) -> Rgb {
        let offset = (y as usize * self.size.0 as usize + x as usize) * 4;
        let bytes = unsafe { std::slice::from_raw_parts(self.bytes.as_ptr(), self.len) };
        Rgb::new(bytes[offset + 2], bytes[offset + 1], bytes[offset])
    }
}

impl Drop for Bitmap {
    fn drop(&mut self) {
        unsafe {
            SelectObject(self.dc, self.original);
            let _ = DeleteObject(self.handle.into());
            let _ = DeleteDC(self.dc);
        }
    }
}

#[derive(Default)]
pub struct ScreenSampler {
    bitmap: Option<Bitmap>,
}

impl ScreenSampler {
    pub fn capture(&mut self, screen: HDC, bar: BarRect) -> Result<ScreenCapture<'_>, String> {
        let size = (bar.width(), bar.height());
        if self.bitmap.as_ref().map(|bitmap| bitmap.size) != Some(size) {
            self.bitmap = Some(Bitmap::new(screen, size.0, size.1)?);
        }
        let bitmap = self.bitmap.as_ref().expect("capture bitmap");
        unsafe {
            BitBlt(
                bitmap.dc,
                0,
                0,
                size.0,
                size.1,
                Some(screen),
                bar.left,
                bar.top,
                SRCCOPY,
            )
            .map_err(|error| format!("BitBlt failed: {error}"))?;
            if !GdiFlush().as_bool() {
                return Err("GdiFlush failed".into());
            }
        }
        Ok(ScreenCapture { bar, bitmap })
    }
}

pub struct ScreenCapture<'a> {
    bar: BarRect,
    bitmap: &'a Bitmap,
}

impl ScreenCapture<'_> {
    pub fn reference_rgb(&self, guard: BarRect) -> Rgb {
        self.bitmap
            .pixel(guard.left - self.bar.left, self.bar.height() / 2)
    }

    /// UIA checks the actual controls even underneath a retained widget.
    /// Exclude Marrow's own painted rectangle if the compositor includes it
    /// in the capture, and continue checking the visible clearance around it.
    pub fn is_blank(&self, guard: BarRect, own_card: Option<BarRect>) -> bool {
        const EDGE_ROWS: i32 = 2;
        const CHANNEL_TOLERANCE: u8 = 14;

        if !self.bar.contains(guard) || guard.width() <= 0 || self.bar.height() <= EDGE_ROWS * 2 {
            return false;
        }

        let left = guard.left - self.bar.left;
        for y in EDGE_ROWS..self.bar.height() - EDGE_ROWS {
            let mut reference: Option<Rgb> = None;
            for x in left..guard.right - self.bar.left {
                if own_card.is_some_and(|card| {
                    let screen_x = x + self.bar.left;
                    let screen_y = y + self.bar.top;
                    (card.left..card.right).contains(&screen_x)
                        && (card.top..card.bottom).contains(&screen_y)
                }) {
                    continue;
                }
                let pixel = self.bitmap.pixel(x, y);
                let baseline = *reference.get_or_insert(pixel);
                if baseline.r.abs_diff(pixel.r) > CHANNEL_TOLERANCE
                    || baseline.g.abs_diff(pixel.g) > CHANNEL_TOLERANCE
                    || baseline.b.abs_diff(pixel.b) > CHANNEL_TOLERANCE
                {
                    return false;
                }
            }
        }
        true
    }
}
