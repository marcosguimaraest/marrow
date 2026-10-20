---
name: Organic Collage & Raw Data
colors:
  surface: '#fcf9f0'
  surface-dim: '#dddad1'
  surface-bright: '#fcf9f0'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3ea'
  surface-container: '#f1eee5'
  surface-container-high: '#ebe8df'
  surface-container-highest: '#e5e2da'
  on-surface: '#1c1c17'
  on-surface-variant: '#414942'
  inverse-surface: '#31312b'
  inverse-on-surface: '#f4f1e8'
  outline: '#717972'
  outline-variant: '#c1c8c0'
  surface-tint: '#3f674d'
  primary: '#0d3721'
  on-primary: '#ffffff'
  primary-container: '#264e36'
  on-primary-container: '#93bea0'
  inverse-primary: '#a5d1b1'
  secondary: '#9b4511'
  on-secondary: '#ffffff'
  secondary-container: '#fe9258'
  on-secondary-container: '#712c00'
  tertiary: '#422c00'
  on-tertiary: '#ffffff'
  tertiary-container: '#5e4100'
  on-tertiary-container: '#e8a928'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#c0edcc'
  primary-fixed-dim: '#a5d1b1'
  on-primary-fixed: '#002110'
  on-primary-fixed-variant: '#274f37'
  secondary-fixed: '#ffdbcb'
  secondary-fixed-dim: '#ffb692'
  on-secondary-fixed: '#341100'
  on-secondary-fixed-variant: '#793000'
  tertiary-fixed: '#ffdeaa'
  tertiary-fixed-dim: '#fdbb3b'
  on-tertiary-fixed: '#271900'
  on-tertiary-fixed-variant: '#5f4100'
  background: '#fcf9f0'
  on-background: '#1c1c17'
  surface-variant: '#e5e2da'
typography:
  headline-xl:
    fontFamily: Epilogue
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 54px
  headline-xl-mobile:
    fontFamily: Epilogue
    fontSize: 34px
    fontWeight: '800'
    lineHeight: 40px
  headline-lg:
    fontFamily: Epilogue
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 42px
  headline-lg-mobile:
    fontFamily: Epilogue
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 32px
  headline-md:
    fontFamily: Epilogue
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 30px
  body-lg:
    fontFamily: Space Grotesk
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Space Grotesk
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: Space Grotesk
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  metric-display:
    fontFamily: JetBrains Mono
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 44px
  metric-display-mobile:
    fontFamily: JetBrains Mono
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 32px
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '500'
    lineHeight: 14px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-desktop: 2.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

The design system blends tactile organic nature, zine-inspired cutouts, and unsparing data clarity. It rejects corporate sterile productivity dashboards in favor of an earth-rooted field notebook: warm speckled surfaces, crayon scribbles, and collage-style paper layers, juxtaposed against razor-sharp monospace metrics tracking real living versus doomscrolling.

The emotional tone balances grounded mindfulness with candid reality checks. Visuals draw inspiration from editorial paste-ups, field naturalist journals, risograph art, and analog time tracking cards. 

Four primary life domain buckets ground the hierarchy:
- **Academia (Fitness/Body):** Mossy, active forest green and chalk textures.
- **Diversão (Play/Rest):** Warm sunflower mustard and freehand scribble highlights.
- **Estudo (Deep Study):** Baked terracotta and focused clay tones.
- **Trabalho (Work/Execution):** Deep cedar charcoal and precise ruled lines.

## Colors

The palette reproduces organic matter, dry pigments, and unbleached paper stocks:
- **Primary (`#264e36` - Forest Canopy):** Anchors dominant UI buttons, primary progress bars, navigation frames, and the "Academia" category.
- **Secondary (`#e07a43` - Terracotta Clay):** Represents intentional grit, deep effort, focus states, and the "Estudo" category.
- **Tertiary (`#e8a928` - Sun Mustard / Crayon):** Provides joyful highlight washes, attention markers, alerts, and the "Diversão" category.
- **Neutral Base (`#f5f2e9` - Recycled Oatmeal):** Replaces clinical stark white with raw cardstock, accompanied by `#1b221e` (Deep Peat) for text and `#415349` (Herb Sage) for auxiliary badges.
- **Semantic Contrast Tones:** Doomscroll metrics use a stark, chalky warning wash (`#c93b2b`), while reclaimed deep focus time glows with vibrant moss sprout (`#4f834d`).

## Typography

Typography establishes tension between humanistic editorial expression and computational tracking:
- **Headlines (Epilogue):** Chunky, muscular letterforms with editorial weight evoke printed posters, bold zine covers, and analog field manuals.
- **Body Text (Space Grotesk):** A tech-grotesque hybrid that ensures effortless readability in notes, task logs, and reflection entries.
- **Numbers & Metrics (JetBrains Mono):** Dedicated to time durations (`03h 42m`), ratio tickers, screen-time counters, and data tables. It renders unvarnished data with clockwork precision.
- **Handwritten / Crayon Accents:** Micro-annotations, arrows, and spontaneous tally strokes function as graphical SVGs overlaid at subtle rotational angles (`-2deg` to `+3deg`).

## Layout & Spacing

The layout model pairs a structured fluid grid with asymmetrical paper-cutout offsets:
- **Canvas & Grids:** A 4-column layout on mobile scaling to 12 columns on desktop (`max-width: 1280px`). Content containers emulate taped cards, clipped receipts, and index dividers.
- **Asymmetry & Overlap:** Certain floating statistics, handwritten pill markers, and sticker badges intentionally break column boundaries by `-0.5rem` to `-1rem` margins to emulate real collages.
- **Rhythm:** Spacing follows a modular `0.25rem` (4px) scale, prioritizing breathable vertical white space (`space-xl`) between activity categories, coupled with compact gaps (`space-xs` and `space-sm`) inside raw data rows and timers.

## Elevation & Depth

Visual hierarchy abandons digital gaussian blurs in favor of material layering and cardboard drop offsets:
- **Paper Stack Shadows:** Hard-edged, tactile offset shadows (`2px 2px 0px #1b221e` or `4px 4px 0px #264e36`) mimic heavy physical card stock lying on a desk.
- **Tonal Substrates:** Surfaces range from base recycled parchment (`#f5f2e9`) up to tinted card surfaces (`#ede8dc`, `#e3ddce`) for secondary tiers and inset activity wells.
- **Collage Cutout Borders:** High-emphasis components feature irregular or rough-edge sticker outlines (`border: 1.5px solid #1b221e`), occasionally styled with perforated borders (`border-style: dashed`) to evoke tear-off ticket stubs.

## Shapes

The shape vocabulary uses subtle edge softness (`roundedness: 1` — base `4px`, `rounded-lg` `8px`), reminiscent of vintage stamped library cards, ticket books, and hand-cut paper. Extreme pill shapes are strictly reserved for crayon tape tags and handwritten sticky labels. Cards never use slippery, over-curved borders, preserving an organic craft feel.

## Components

### Buttons
- **Primary Action (Log Time, Start Block):** Background in Forest Canopy (`#264e36`) with light paper text (`#f5f2e9`), wrapped in a 1.5px solid Peat outline with a crisp 3px hard bottom-right shadow. Active state shifts the button 2px down and right, collapsing the shadow.
- **Secondary (Pause, Filter):** Unbleached paper background with dashed or solid outline, styled like stamped cards.
- **Doomscroll Alert Trigger:** Stark terracotta or warning tint with urgent monospaced labels.

### Chips & Category Badges
- **Category Indicators:**
  - *Academia:* Deep moss fill with white mono typography and an organic leaf/dumb-bell sketch marker.
  - *Diversão:* Mustard background with Peat text and a relaxed wavy underline accent.
  - *Estudo:* Terracotta wash with structured micro-borders.
  - *Trabalho:* Peat fill with crisp white mono tags.
- Free-form tags feature slight random CSS rotations (`transform: rotate(-1deg)` / `rotate(1.5deg)`) to reinforce the paper-scrap aesthetic.

### Data Cards & Comparison Panels
- **Effective Time vs. Doomscrolling:** Twin juxtaposed panels styled as field receipts. The "Effective Time" card sits on a calm tinted card stock with solid mono counters; the "Doomscrolling" panel features a hatched or crayon-scribbled border with high-contrast red-clay tallies.
- **Card Frames:** Hard borders with inner padding (`space-md`), labeled at the top left using `label-sm` monospaced tags enclosed in brackets (`[ LOG // 04 ]`).

### Inputs & Time Selectors
- **Input Fields:** Styled as ruled notebook lines or ledger boxes. The bottom border is a deliberate 1.5px solid or dotted line, while background fills match textured oat paper. Focused fields trigger a sunflower crayon outline highlight.
- **Time Pickers:** Monospace segmented digital blocks mimicking analog mechanical counters.

### Checkboxes & Radio Toggles
- Custom checkbox icons styled as hand-drawn marker squares; checked states reveal a rough, imperfect chalk "X" or bold checkmark.
- Radio buttons feature hand-stamped concentric circles.

### Ledger Lists & Timelines
- Vertical timeline tracks represented by continuous ruled green lines with small stamped node circles. 
- Log items function as compact receipt rows with mono-aligned durations on the far right.