//! System preference probes that shape the widget's motion and contrast.

use std::ffi::c_void;

use windows::Win32::Graphics::Gdi::{GetSysColor, COLOR_BTNFACE, COLOR_BTNTEXT, SYS_COLOR_INDEX};
use windows::Win32::UI::Accessibility::{HCF_HIGHCONTRASTON, HIGHCONTRASTW};
use windows::Win32::UI::WindowsAndMessaging::{
    SystemParametersInfoW, SPI_GETCLIENTAREAANIMATION, SPI_GETHIGHCONTRAST,
    SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS,
};

use super::super::color::Rgb;
use super::super::theme::ContrastColors;

/// True when the user disabled client-area animations.
pub fn reduce_motion() -> bool {
    let mut enabled: i32 = 1;
    let ok = unsafe {
        SystemParametersInfoW(
            SPI_GETCLIENTAREAANIMATION,
            0,
            Some(&mut enabled as *mut i32 as *mut c_void),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        )
        .is_ok()
    };
    ok && enabled == 0
}

/// Use the user's active button palette in a Windows contrast theme.
pub fn contrast_colors() -> Option<ContrastColors> {
    let mut contrast = HIGHCONTRASTW {
        cbSize: std::mem::size_of::<HIGHCONTRASTW>() as u32,
        ..Default::default()
    };
    let ok = unsafe {
        SystemParametersInfoW(
            SPI_GETHIGHCONTRAST,
            contrast.cbSize,
            Some(&mut contrast as *mut HIGHCONTRASTW as *mut c_void),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        )
        .is_ok()
    };
    (ok && (contrast.dwFlags.0 & HCF_HIGHCONTRASTON.0) != 0).then(|| ContrastColors {
        ink: system_color(COLOR_BTNTEXT),
        badge_fill: system_color(COLOR_BTNFACE),
    })
}

fn system_color(index: SYS_COLOR_INDEX) -> Rgb {
    let [r, g, b, _] = unsafe { GetSysColor(index) }.to_le_bytes();
    Rgb::new(r, g, b)
}
