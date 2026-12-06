//! Pulse timing for the taskbar wash.
//!
//! The animation phase is owned natively and shared by every monitor so the
//! copies stay in sync regardless of frontend timer ticks. A single [`Pulse`]
//! is created per worker and read by all surfaces.

use std::time::Instant;

/// One full pulse cycle.
pub const PULSE_PERIOD_MS: f64 = 2200.0;
/// Wash opacity at the bottom of the cycle.
pub const WASH_BASE_ALPHA: f64 = 0.14;
/// Extra opacity at the top of the cycle.
pub const WASH_SWING_ALPHA: f64 = 0.22;
/// Fixed opacity for the steady paused tint.
pub const PAUSED_ALPHA: f64 = 0.18;

/// Raised-cosine pulse in `0.0..=1.0` for an elapsed time in milliseconds.
pub fn pulse_intensity(elapsed_ms: f64) -> f64 {
    let phase = elapsed_ms / PULSE_PERIOD_MS * std::f64::consts::TAU;
    (1.0 - phase.cos()) / 2.0
}

/// Wash opacity for a state. The paused tint never animates.
pub fn wash_alpha(intensity: f64, steady: bool) -> f64 {
    if steady {
        PAUSED_ALPHA
    } else {
        WASH_BASE_ALPHA + intensity.clamp(0.0, 1.0) * WASH_SWING_ALPHA
    }
}

/// A monotonic clock shared by every surface on the worker thread.
#[derive(Debug)]
pub struct Pulse {
    origin: Instant,
    reduce_motion: bool,
}

impl Pulse {
    pub fn new(reduce_motion: bool) -> Self {
        Self {
            origin: Instant::now(),
            reduce_motion,
        }
    }

    pub fn phase_ms(&self) -> f64 {
        self.origin.elapsed().as_secs_f64() * 1000.0
    }

    /// Current intensity, forced to `0.0` when the user disabled animations.
    pub fn intensity(&self) -> f64 {
        if self.reduce_motion {
            0.0
        } else {
            pulse_intensity(self.phase_ms())
        }
    }

    pub fn set_reduce_motion(&mut self, reduce_motion: bool) {
        self.reduce_motion = reduce_motion;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pulse_starts_and_peaks_at_expected_phase() {
        assert!(pulse_intensity(0.0).abs() < 1e-9);
        assert!((pulse_intensity(PULSE_PERIOD_MS / 2.0) - 1.0).abs() < 1e-9);
        assert!(pulse_intensity(PULSE_PERIOD_MS).abs() < 1e-9);
    }

    #[test]
    fn pulse_stays_in_unit_range() {
        for step in 0..200 {
            let value = pulse_intensity(step as f64 * 17.0);
            assert!(
                (0.0..=1.0).contains(&value),
                "intensity {value} out of range"
            );
        }
    }

    #[test]
    fn wash_alpha_matches_contract() {
        assert!((wash_alpha(0.0, false) - WASH_BASE_ALPHA).abs() < 1e-9);
        assert!((wash_alpha(1.0, false) - (WASH_BASE_ALPHA + WASH_SWING_ALPHA)).abs() < 1e-9);
        // Paused ignores intensity entirely.
        assert!((wash_alpha(1.0, true) - PAUSED_ALPHA).abs() < 1e-9);
        assert!((wash_alpha(0.0, true) - PAUSED_ALPHA).abs() < 1e-9);
    }

    #[test]
    fn reduce_motion_pins_intensity_to_zero() {
        let pulse = Pulse::new(true);
        assert_eq!(pulse.intensity(), 0.0);
        assert!(pulse.phase_ms() >= 0.0);
    }
}
