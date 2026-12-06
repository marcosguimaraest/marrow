//! Color parsing and blending for the taskbar focus widget.
//!
//! The wire contract uses `#RRGGBB` strings. Everything here is platform
//! independent so the arithmetic can be unit tested without Win32.

/// An opaque sRGB color.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rgb {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

impl Rgb {
    pub const fn new(r: u8, g: u8, b: u8) -> Self {
        Self { r, g, b }
    }

    /// Parse a strict `#RRGGBB` string. Shorthand and named colors are
    /// rejected so a malformed preference cannot reach the native layer.
    pub fn parse(value: &str) -> Option<Self> {
        let bytes = value.as_bytes();
        if bytes.len() != 7 || bytes[0] != b'#' || !bytes[1..].iter().all(u8::is_ascii_hexdigit) {
            return None;
        }
        let mut channels = [0u8; 3];
        for (index, chunk) in bytes[1..].chunks(2).enumerate() {
            let text = std::str::from_utf8(chunk).ok()?;
            channels[index] = u8::from_str_radix(text, 16).ok()?;
        }
        Some(Self::new(channels[0], channels[1], channels[2]))
    }

    /// Linear interpolation to `other`. `t` is clamped to `0.0..=1.0`.
    pub fn mix(self, other: Rgb, t: f32) -> Rgb {
        let t = t.clamp(0.0, 1.0);
        let lerp = |a: u8, b: u8| -> u8 {
            (a as f32 + (b as f32 - a as f32) * t)
                .round()
                .clamp(0.0, 255.0) as u8
        };
        Rgb::new(
            lerp(self.r, other.r),
            lerp(self.g, other.g),
            lerp(self.b, other.b),
        )
    }

    /// Blend toward solid white. Used to derive the pulse highlight from a
    /// user-selected base so custom colors still animate.
    pub fn lighten(self, t: f32) -> Rgb {
        self.mix(Rgb::new(255, 255, 255), t)
    }

    /// WCAG relative luminance in `0.0..=1.0`.
    pub fn luminance(self) -> f32 {
        fn channel(value: u8) -> f32 {
            let c = value as f32 / 255.0;
            if c <= 0.04045 {
                c / 12.92
            } else {
                ((c + 0.055) / 1.055).powf(2.4)
            }
        }
        0.2126 * channel(self.r) + 0.7152 * channel(self.g) + 0.0722 * channel(self.b)
    }

    /// True when the color is dark enough to need light ink.
    pub fn is_dark(self) -> bool {
        // Near the point at which light and dark Marrow inks have equal contrast.
        self.luminance() < 0.20
    }

    /// BGRA bytes with premultiplied alpha, ready for `UpdateLayeredWindow`
    /// with `AC_SRC_ALPHA`.
    pub fn premultiplied_bgra(self, alpha: f32) -> [u8; 4] {
        let a = (alpha.clamp(0.0, 1.0) * 255.0).round() as u32;
        let channel = |value: u8| -> u8 {
            // Premultiply in 0..=255 space and round to nearest.
            ((value as u32 * a + 127) / 255) as u8
        };
        [channel(self.b), channel(self.g), channel(self.r), a as u8]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_hex_in_either_case() {
        let color = Rgb::parse("#13542e").expect("valid color");
        assert_eq!(color, Rgb::new(0x13, 0x54, 0x2e));
        assert_eq!(Rgb::parse("#C04B12").unwrap(), Rgb::new(0xc0, 0x4b, 0x12));
    }

    #[test]
    fn rejects_malformed_colors() {
        for value in [
            "", "#", "#123", "#12345", "#1234567", "13542e", "#gggggg", "#12 34e", "#+12345",
            "#é2345",
        ] {
            assert!(Rgb::parse(value).is_none(), "should reject {value:?}");
        }
    }

    #[test]
    fn mixes_and_lightens() {
        let base = Rgb::new(0, 0, 0);
        assert_eq!(base.lighten(1.0), Rgb::new(255, 255, 255));
        assert_eq!(base.lighten(0.0), base);
        assert_eq!(base.mix(Rgb::new(100, 200, 50), 0.5), Rgb::new(50, 100, 25));
        // Out of range blends clamp instead of wrapping.
        assert_eq!(base.mix(Rgb::new(10, 10, 10), 2.0), Rgb::new(10, 10, 10));
    }

    #[test]
    fn reports_darkness_from_luminance() {
        assert!(Rgb::new(0x13, 0x54, 0x2e).is_dark());
        assert!(!Rgb::new(0xf8, 0xfa, 0xfc).is_dark());
    }

    #[test]
    fn premultiplies_bgra() {
        // Fully opaque keeps the source channels.
        assert_eq!(
            Rgb::new(0x10, 0x20, 0x30).premultiplied_bgra(1.0),
            [0x30, 0x20, 0x10, 0xff]
        );
        // Half alpha halves each channel and sets the alpha byte.
        assert_eq!(
            Rgb::new(0x10, 0x20, 0x30).premultiplied_bgra(0.5),
            [0x18, 0x10, 0x08, 0x80]
        );
        // Fully transparent leaves no color contribution.
        assert_eq!(
            Rgb::new(0x10, 0x20, 0x30).premultiplied_bgra(0.0),
            [0x00, 0x00, 0x00, 0x00]
        );
    }
}
