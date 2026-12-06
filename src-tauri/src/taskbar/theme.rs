//! Widget ink and wash opacity for the taskbar's current appearance.

use super::animation;
use super::color::Rgb;

const INK_LIGHT: Rgb = Rgb::new(0xf6, 0xf5, 0xfa);
const INK_DARK: Rgb = Rgb::new(0x18, 0x18, 0x16);
const BADGE_FILL: Rgb = Rgb::new(0xf2, 0xa9, 0x00);
const CONTRAST_WASH_ALPHA: f64 = 0.10;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ContrastColors {
    pub ink: Rgb,
    pub badge_fill: Rgb,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Theme {
    pub dark: bool,
    pub contrast: Option<ContrastColors>,
}

impl Theme {
    pub fn ink(&self) -> Rgb {
        self.contrast
            .map_or(if self.dark { INK_LIGHT } else { INK_DARK }, |colors| {
                colors.ink
            })
    }

    pub fn badge_fill(&self) -> Rgb {
        self.contrast.map_or(BADGE_FILL, |colors| colors.badge_fill)
    }

    pub fn badge_ink(&self) -> Rgb {
        self.contrast.map_or(INK_DARK, |colors| colors.ink)
    }

    pub fn wash_alpha(&self, intensity: f64, steady: bool) -> f64 {
        if self.contrast.is_some() {
            // Keep the user's high-contrast shell colors readable.
            CONTRAST_WASH_ALPHA
        } else {
            animation::wash_alpha(intensity, steady)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ink_follows_bar_brightness() {
        let dark = Theme {
            dark: true,
            ..Theme::default()
        };
        assert!(!dark.ink().is_dark());
        assert!(Theme::default().ink().is_dark());
    }

    #[test]
    fn contrast_theme_uses_system_ink_and_limits_wash() {
        let colors = ContrastColors {
            ink: Rgb::new(255, 255, 0),
            badge_fill: Rgb::new(0, 0, 0),
        };
        let contrast = Theme {
            contrast: Some(colors),
            ..Theme::default()
        };
        assert_eq!(contrast.ink(), colors.ink);
        assert_eq!(contrast.badge_fill(), colors.badge_fill);
        assert_eq!(contrast.badge_ink(), colors.ink);
        assert_eq!(
            contrast.wash_alpha(0.0, false),
            contrast.wash_alpha(1.0, false)
        );
        assert!(contrast.wash_alpha(1.0, false) < Theme::default().wash_alpha(0.0, false));
    }
}
