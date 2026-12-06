//! Direct2D/DirectWrite rendering for one widget surface.
//!
//! Text is drawn on an `ID2D1DeviceContext` with
//! `D2D1_DRAW_TEXT_OPTIONS_ENABLE_COLOR_FONT` to keep the literal color goose.

use windows::core::{w, Error, Interface, BOOL, HSTRING, PCWSTR};
use windows::Win32::Foundation::{E_FAIL, E_INVALIDARG, HMODULE};
use windows::Win32::Graphics::Direct2D::Common::{
    D2D1_ALPHA_MODE_PREMULTIPLIED, D2D1_COLOR_F, D2D1_PIXEL_FORMAT, D2D_RECT_F, D2D_SIZE_U,
};
use windows::Win32::Graphics::Direct2D::{
    D2D1CreateFactory, ID2D1Bitmap1, ID2D1DeviceContext, ID2D1Factory1,
    D2D1_BITMAP_OPTIONS_CANNOT_DRAW, D2D1_BITMAP_OPTIONS_CPU_READ, D2D1_BITMAP_OPTIONS_TARGET,
    D2D1_BITMAP_PROPERTIES1, D2D1_DEVICE_CONTEXT_OPTIONS_NONE, D2D1_DRAW_TEXT_OPTIONS_CLIP,
    D2D1_DRAW_TEXT_OPTIONS_ENABLE_COLOR_FONT, D2D1_FACTORY_TYPE_SINGLE_THREADED,
    D2D1_MAP_OPTIONS_READ, D2D1_ROUNDED_RECT,
};
use windows::Win32::Graphics::Direct3D::{
    D3D_DRIVER_TYPE, D3D_DRIVER_TYPE_HARDWARE, D3D_DRIVER_TYPE_WARP, D3D_FEATURE_LEVEL_11_0,
};
use windows::Win32::Graphics::Direct3D11::{
    D3D11CreateDevice, ID3D11Device, D3D11_CREATE_DEVICE_BGRA_SUPPORT, D3D11_SDK_VERSION,
};
use windows::Win32::Graphics::DirectWrite::{
    DWriteCreateFactory, IDWriteFactory, IDWriteTextFormat, IDWriteTextLayout,
    DWRITE_FACTORY_TYPE_SHARED, DWRITE_FONT_STRETCH_NORMAL, DWRITE_FONT_STYLE_NORMAL,
    DWRITE_FONT_WEIGHT_BOLD, DWRITE_FONT_WEIGHT_MEDIUM, DWRITE_FONT_WEIGHT_NORMAL,
    DWRITE_PARAGRAPH_ALIGNMENT_NEAR, DWRITE_TEXT_ALIGNMENT_LEADING, DWRITE_TEXT_ALIGNMENT_TRAILING,
    DWRITE_TEXT_METRICS, DWRITE_TRIMMING, DWRITE_TRIMMING_GRANULARITY_CHARACTER,
    DWRITE_WORD_WRAPPING_NO_WRAP,
};
use windows::Win32::Graphics::Dxgi::Common::DXGI_FORMAT_B8G8R8A8_UNORM;
use windows::Win32::Graphics::Dxgi::IDXGIDevice;
use windows_numerics::Vector2;

use super::super::color::Rgb;
use super::super::layout::WidgetMetrics;
use super::super::payload::WidgetModel;
use super::super::theme::Theme;

const HEADING_FAMILY: windows::core::PCWSTR = w!("Clash Display");
const BODY_FAMILY: windows::core::PCWSTR = w!("Plus Jakarta Sans");
const FALLBACK_FAMILY: PCWSTR = w!("Segoe UI");
const EMOJI_FAMILY: windows::core::PCWSTR = w!("Segoe UI Emoji");
const LOCALE: windows::core::PCWSTR = w!("pt-BR");

/// Near-invisible backdrop alpha (1/255). It keeps the whole card hit-testable
/// for the restore click while reading as "directly on the tinted taskbar".
const HIT_BACKDROP_ALPHA: f32 = 1.0 / 255.0;

pub struct Renderer {
    dc: ID2D1DeviceContext,
    dwrite: IDWriteFactory,
    heading: PCWSTR,
    body: PCWSTR,
    size: (u32, u32),
    target: Option<ID2D1Bitmap1>,
    staging: Option<ID2D1Bitmap1>,
}

fn pixel_format() -> D2D1_PIXEL_FORMAT {
    D2D1_PIXEL_FORMAT {
        format: DXGI_FORMAT_B8G8R8A8_UNORM,
        alphaMode: D2D1_ALPHA_MODE_PREMULTIPLIED,
    }
}

fn bitmap_props(
    options: windows::Win32::Graphics::Direct2D::D2D1_BITMAP_OPTIONS,
) -> D2D1_BITMAP_PROPERTIES1 {
    D2D1_BITMAP_PROPERTIES1 {
        pixelFormat: pixel_format(),
        dpiX: 96.0,
        dpiY: 96.0,
        bitmapOptions: options,
        colorContext: std::mem::ManuallyDrop::new(None),
    }
}

impl Renderer {
    pub fn new() -> windows::core::Result<Self> {
        Self::with_driver(D3D_DRIVER_TYPE_HARDWARE)
            .or_else(|_| Self::with_driver(D3D_DRIVER_TYPE_WARP))
    }

    fn with_driver(driver: D3D_DRIVER_TYPE) -> windows::core::Result<Self> {
        unsafe {
            let factory: ID2D1Factory1 =
                D2D1CreateFactory(D2D1_FACTORY_TYPE_SINGLE_THREADED, None)?;
            let mut d3d: Option<ID3D11Device> = None;
            let levels = [D3D_FEATURE_LEVEL_11_0];
            D3D11CreateDevice(
                None,
                driver,
                HMODULE::default(),
                D3D11_CREATE_DEVICE_BGRA_SUPPORT,
                Some(&levels),
                D3D11_SDK_VERSION,
                Some(&mut d3d),
                None,
                None,
            )?;
            let d3d = d3d.ok_or_else(|| Error::from_hresult(E_FAIL))?;
            let dxgi: IDXGIDevice = d3d.cast()?;
            let device = factory.CreateDevice(&dxgi)?;
            let dc = device.CreateDeviceContext(D2D1_DEVICE_CONTEXT_OPTIONS_NONE)?;
            let dwrite: IDWriteFactory = DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED)?;
            let heading = available_font(&dwrite, HEADING_FAMILY);
            let body = available_font(&dwrite, BODY_FAMILY);
            Ok(Self {
                dc,
                dwrite,
                heading,
                body,
                size: (0, 0),
                target: None,
                staging: None,
            })
        }
    }

    fn ensure_bitmaps(&mut self, width: u32, height: u32) -> windows::core::Result<()> {
        if self.size == (width, height) && self.target.is_some() {
            return Ok(());
        }
        unsafe {
            let size = D2D_SIZE_U { width, height };
            let target =
                self.dc
                    .CreateBitmap(size, None, 0, &bitmap_props(D2D1_BITMAP_OPTIONS_TARGET))?;
            let staging = self.dc.CreateBitmap(
                size,
                None,
                0,
                &bitmap_props(D2D1_BITMAP_OPTIONS_CPU_READ | D2D1_BITMAP_OPTIONS_CANNOT_DRAW),
            )?;
            self.target = Some(target);
            self.staging = Some(staging);
            self.size = (width, height);
        }
        Ok(())
    }

    fn format(
        &self,
        family: windows::core::PCWSTR,
        weight: windows::Win32::Graphics::DirectWrite::DWRITE_FONT_WEIGHT,
        size: f32,
    ) -> windows::core::Result<IDWriteTextFormat> {
        unsafe {
            let format = self.dwrite.CreateTextFormat(
                family,
                None,
                weight,
                DWRITE_FONT_STYLE_NORMAL,
                DWRITE_FONT_STRETCH_NORMAL,
                size,
                LOCALE,
            )?;
            format.SetParagraphAlignment(DWRITE_PARAGRAPH_ALIGNMENT_NEAR)?;
            format.SetWordWrapping(DWRITE_WORD_WRAPPING_NO_WRAP)?;
            Ok(format)
        }
    }

    fn layout(
        &self,
        text: &str,
        format: &IDWriteTextFormat,
        max_width: f32,
        max_height: f32,
    ) -> windows::core::Result<IDWriteTextLayout> {
        let hstring = HSTRING::from(text);
        unsafe {
            self.dwrite
                .CreateTextLayout(&hstring, format, max_width, max_height)
        }
    }

    fn trimmed_layout(
        &self,
        text: &str,
        format: &IDWriteTextFormat,
        width: f32,
        height: f32,
    ) -> windows::core::Result<IDWriteTextLayout> {
        let layout = self.layout(text, format, width, height)?;
        unsafe {
            let ellipsis = self.dwrite.CreateEllipsisTrimmingSign(format)?;
            layout.SetTrimming(
                &DWRITE_TRIMMING {
                    granularity: DWRITE_TRIMMING_GRANULARITY_CHARACTER,
                    ..Default::default()
                },
                &ellipsis,
            )?;
        }
        Ok(layout)
    }

    fn brush(
        &self,
        color: D2D1_COLOR_F,
    ) -> windows::core::Result<windows::Win32::Graphics::Direct2D::ID2D1SolidColorBrush> {
        unsafe { self.dc.CreateSolidColorBrush(&color, None) }
    }

    /// Render premultiplied BGRA for the widget's layered HWND.
    pub fn render_into(
        &mut self,
        metrics: &WidgetMetrics,
        model: &WidgetModel,
        theme: &Theme,
        out: &mut [u8],
    ) -> windows::core::Result<()> {
        let width = metrics.width.round().max(1.0) as u32;
        let height = metrics.height.round().max(1.0) as u32;
        let row_bytes = width as usize * 4;
        if out.len() != row_bytes * height as usize {
            return Err(Error::from_hresult(E_INVALIDARG));
        }
        self.ensure_bitmaps(width, height)?;
        let target = self.target.as_ref().expect("target bitmap");
        let staging = self.staging.as_ref().expect("staging bitmap");

        unsafe {
            self.dc.SetTarget(target);
            self.dc.BeginDraw();
            self.dc.Clear(Some(&D2D1_COLOR_F {
                r: 0.0,
                g: 0.0,
                b: 0.0,
                a: 0.0,
            }));

            let draw = self.draw_widget(metrics, model, theme);
            let end = self.dc.EndDraw(None, None);
            self.dc.SetTarget(None);
            end?;
            draw?;
            staging.CopyFromBitmap(None, target, None)?;
            let mapped = staging.Map(D2D1_MAP_OPTIONS_READ)?;
            let pitch = mapped.pitch as usize;
            if mapped.bits.is_null() || pitch < row_bytes {
                let _ = staging.Unmap();
                return Err(Error::from_hresult(E_FAIL));
            }
            let src = std::slice::from_raw_parts(mapped.bits as *const u8, pitch * height as usize);
            for (dst, source) in out.chunks_exact_mut(row_bytes).zip(src.chunks_exact(pitch)) {
                dst.copy_from_slice(&source[..row_bytes]);
            }
            staging.Unmap()
        }
    }

    unsafe fn draw_widget(
        &self,
        metrics: &WidgetMetrics,
        model: &WidgetModel,
        theme: &Theme,
    ) -> windows::core::Result<()> {
        let backdrop = self.brush(D2D1_COLOR_F {
            a: HIT_BACKDROP_ALPHA,
            ..Default::default()
        })?;
        self.dc
            .FillRectangle(&rect(0.0, 0.0, metrics.width, metrics.height), &backdrop);
        self.draw_goose(metrics, theme)?;
        if model.is_idle() {
            self.draw_idle(metrics, theme)
        } else {
            self.draw_details(metrics, model, theme)
        }
    }

    unsafe fn draw_goose(
        &self,
        metrics: &WidgetMetrics,
        theme: &Theme,
    ) -> windows::core::Result<()> {
        let format = self.format(EMOJI_FAMILY, DWRITE_FONT_WEIGHT_NORMAL, metrics.icon_font)?;
        format.SetTextAlignment(DWRITE_TEXT_ALIGNMENT_LEADING)?;
        let layout = self.layout(
            "\u{1FABF}",
            &format,
            metrics.icon.width(),
            metrics.icon.height(),
        )?;
        // The goose is drawn with no badge or panel behind it.
        let brush = self.brush(color(theme.ink(), 1.0))?;
        self.dc.DrawTextLayout(
            Vector2 {
                X: metrics.icon.left,
                Y: metrics.icon.top,
            },
            &layout,
            &brush,
            D2D1_DRAW_TEXT_OPTIONS_ENABLE_COLOR_FONT,
        );
        Ok(())
    }

    unsafe fn draw_idle(
        &self,
        metrics: &WidgetMetrics,
        theme: &Theme,
    ) -> windows::core::Result<()> {
        let format = self.format(self.heading, DWRITE_FONT_WEIGHT_BOLD, metrics.title_font)?;
        format.SetTextAlignment(DWRITE_TEXT_ALIGNMENT_LEADING)?;
        let layout = self.layout(
            "PRONTO",
            &format,
            metrics.title.width(),
            metrics.title.height(),
        )?;
        let brush = self.brush(color(theme.ink(), 1.0))?;
        // Vertically center the label in the compact pill.
        let y = ((metrics.height - metrics.title.height()) / 2.0).max(0.0);
        self.dc.DrawTextLayout(
            Vector2 {
                X: metrics.title.left,
                Y: y,
            },
            &layout,
            &brush,
            D2D1_DRAW_TEXT_OPTIONS_CLIP,
        );
        Ok(())
    }

    unsafe fn draw_details(
        &self,
        metrics: &WidgetMetrics,
        model: &WidgetModel,
        theme: &Theme,
    ) -> windows::core::Result<()> {
        let title_text = model.title.as_deref().unwrap_or("Foco");
        let heading = self.format(self.heading, DWRITE_FONT_WEIGHT_BOLD, metrics.title_font)?;
        heading.SetTextAlignment(DWRITE_TEXT_ALIGNMENT_LEADING)?;
        let title_layout = self.trimmed_layout(
            title_text,
            &heading,
            metrics.title.width(),
            metrics.title.height(),
        )?;
        let ink = self.brush(color(theme.ink(), 1.0))?;
        self.dc.DrawTextLayout(
            Vector2 {
                X: metrics.title.left,
                Y: metrics.title.top,
            },
            &title_layout,
            &ink,
            D2D1_DRAW_TEXT_OPTIONS_CLIP,
        );

        if let Some(milestone) = model.milestone.as_deref() {
            self.draw_milestone_badge(metrics, milestone, theme)?;
        }

        let timer_format =
            self.format(self.heading, DWRITE_FONT_WEIGHT_BOLD, metrics.timer_font)?;
        timer_format.SetTextAlignment(DWRITE_TEXT_ALIGNMENT_TRAILING)?;
        let clock = model.clock();
        let timer_layout = self.layout(
            &clock,
            &timer_format,
            metrics.timer.width(),
            metrics.timer.height(),
        )?;
        let timer_ink = self.brush(color(theme.ink(), 1.0))?;
        self.dc.DrawTextLayout(
            Vector2 {
                X: metrics.timer.left,
                Y: metrics.timer.top,
            },
            &timer_layout,
            &timer_ink,
            D2D1_DRAW_TEXT_OPTIONS_CLIP,
        );

        if model.is_steady() {
            // Two steady bars before the elapsed clock.
            let bar = self.brush(color(theme.ink(), 0.9))?;
            let scale = metrics.timer_font / 18.0;
            let top = metrics.timer.top + 4.0 * scale;
            let bottom = metrics.timer.bottom - 4.0 * scale;
            let left = metrics.timer.left - 8.0 * scale;
            self.dc
                .FillRectangle(&rect(left, top, left + 2.0 * scale, bottom), &bar);
            self.dc.FillRectangle(
                &rect(left + 4.0 * scale, top, left + 6.0 * scale, bottom),
                &bar,
            );
        }
        Ok(())
    }

    unsafe fn draw_milestone_badge(
        &self,
        metrics: &WidgetMetrics,
        milestone: &str,
        theme: &Theme,
    ) -> windows::core::Result<()> {
        let body = self.format(self.body, DWRITE_FONT_WEIGHT_MEDIUM, metrics.milestone_font)?;
        body.SetTextAlignment(DWRITE_TEXT_ALIGNMENT_LEADING)?;
        // Measure first so the amber badge hugs the text.
        let measure = self.layout(
            milestone,
            &body,
            metrics.milestone.width(),
            metrics.milestone.height(),
        )?;
        let measured = {
            let mut metrics = DWRITE_TEXT_METRICS::default();
            measure.GetMetrics(&mut metrics)?;
            metrics
        };
        let flag_width = metrics.milestone.height() * 0.7;
        let badge_height = metrics.milestone.height();
        let scale = badge_height / 14.0;
        let inner_pad = 4.0 * scale;
        let label_offset = flag_width + inner_pad * 2.0;
        let badge_width =
            (label_offset + measured.width + inner_pad).min(metrics.milestone.width());
        let badge = D2D1_ROUNDED_RECT {
            rect: rect(
                metrics.milestone.left,
                metrics.milestone.top,
                metrics.milestone.left + badge_width,
                metrics.milestone.top + badge_height,
            ),
            radiusX: badge_height / 2.0,
            radiusY: badge_height / 2.0,
        };
        let fill = self.brush(color(theme.badge_fill(), 1.0))?;
        self.dc.FillRoundedRectangle(&badge, &fill);

        // Small flag mark at the left of the badge.
        let flag_left = metrics.milestone.left + inner_pad;
        let flag_top = metrics.milestone.top + badge_height * 0.2;
        let flag_bottom = metrics.milestone.top + badge_height * 0.8;
        let flag_ink = self.brush(color(theme.badge_ink(), 1.0))?;
        let pole = 1.4 * scale;
        self.dc.FillRectangle(
            &rect(flag_left, flag_top, flag_left + pole, flag_bottom),
            &flag_ink,
        );
        self.dc.FillRectangle(
            &rect(
                flag_left + pole,
                flag_top,
                flag_left + flag_width,
                flag_top + badge_height * 0.3,
            ),
            &flag_ink,
        );

        let text_layout = self.trimmed_layout(
            milestone,
            &body,
            (badge_width - label_offset - inner_pad).max(0.0),
            badge_height,
        )?;
        let text_ink = self.brush(color(theme.badge_ink(), 1.0))?;
        self.dc.DrawTextLayout(
            Vector2 {
                X: metrics.milestone.left + label_offset,
                Y: metrics.milestone.top,
            },
            &text_layout,
            &text_ink,
            D2D1_DRAW_TEXT_OPTIONS_CLIP,
        );
        Ok(())
    }
}

fn available_font(factory: &IDWriteFactory, preferred: PCWSTR) -> PCWSTR {
    unsafe {
        let mut collection = None;
        if factory
            .GetSystemFontCollection(&mut collection, false)
            .is_ok()
        {
            if let Some(collection) = collection {
                let mut index = 0;
                let mut exists = BOOL(0);
                if collection
                    .FindFamilyName(preferred, &mut index, &mut exists)
                    .is_ok()
                    && exists.as_bool()
                {
                    return preferred;
                }
            }
        }
        FALLBACK_FAMILY
    }
}

fn rect(left: f32, top: f32, right: f32, bottom: f32) -> D2D_RECT_F {
    D2D_RECT_F {
        left,
        top,
        right,
        bottom,
    }
}

fn color(rgb: Rgb, alpha: f32) -> D2D1_COLOR_F {
    D2D1_COLOR_F {
        r: rgb.r as f32 / 255.0,
        g: rgb.g as f32 / 255.0,
        b: rgb.b as f32 / 255.0,
        a: alpha,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::taskbar::layout::widget_metrics;
    use crate::taskbar::payload::TaskbarWidgetPayload;

    #[test]
    fn software_renderer_preserves_goose_color_and_reserves_the_timer_column() {
        let mut renderer = Renderer::with_driver(D3D_DRIVER_TYPE_WARP).expect("D3D WARP renderer");
        let mut model: WidgetModel = serde_json::from_str::<TaskbarWidgetPayload>(
            r#"{"state":"paused","title":"Revisar","milestone":"Entrega","seconds":359999}"#,
        )
        .unwrap()
        .sanitize();
        let width = 266;
        let height = 36;
        let metrics = widget_metrics(width, height, 1.0, false);
        let theme = Theme::default();
        let mut short = vec![0; width as usize * height as usize * 4];
        renderer
            .render_into(&metrics, &model, &theme, &mut short)
            .unwrap();

        let rows = short.chunks_exact(width as usize * 4);
        let colored_goose = rows
            .clone()
            .flat_map(|row| {
                row[metrics.icon.left as usize * 4..metrics.icon.right as usize * 4].chunks_exact(4)
            })
            .filter(|pixel| pixel[3] > 128 && pixel[2].saturating_sub(pixel[0]) > 30)
            .count();
        assert!(
            colored_goose > 3,
            "Segoe UI Emoji must draw the goose in color"
        );

        let timer_start = metrics.timer.left as usize * 4;
        let timer_end = metrics.timer.right as usize * 4;
        assert!(rows.clone().any(|row| row[timer_start..timer_end]
            .chunks_exact(4)
            .any(|pixel| pixel[3] > 128)));

        model.title = Some("Título muito longo com acentos. ".repeat(5));
        model.milestone = Some("Nome do marco que precisa de reticências. ".repeat(4));
        let mut long = vec![0; short.len()];
        renderer
            .render_into(&metrics, &model, &theme, &mut long)
            .unwrap();
        assert_ne!(long, short);
        for (short, long) in rows.zip(long.chunks_exact(width as usize * 4)) {
            assert_eq!(&short[timer_start..], &long[timer_start..]);
        }
    }
}
