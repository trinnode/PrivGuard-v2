# Design system. Dark Tech

PrivGuard uses a closed visual language. Two themes share the same shapes,
typography and accents. Only the neutral surfaces change.

## 1. Themes

The root layout reads `pg-theme` from local storage before the page paints.
The value is `system`, `light` or `dark`. The Theme control cycles through
those values in the header and the workspace top bar.

Dark theme:

| Token | Value | Use |
| --- | --- | --- |
| `--canvas` | `#000000` | Page background |
| `--surface` | `#0a0a0a` | Cards, panels, inputs |
| `--surface-sunken` | `#1f1f1f` | Status chips, subtle fills |
| `--ink` / `--ink-strong` | `#ededed` / `#ffffff` | Text |
| `--ink-muted` | `#999999` | Metadata, metric labels |
| `--line` | `rgba(255,255,255,0.145)` | Hairline ring and dividers |
| primary button | `#ffffff` on `#121212` | Square call to action |

Light theme flips the neutrals. The canvas is `#fafafa`, cards are `#ffffff`,
text is `#121212` and muted text is `#666666`. The accents stay the same.

The only accents in either theme are `#52a8ff` for active states and focus,
and `#62c073` for positive states. Neutral errors use `#ededed` in dark mode
and `#121212` in light mode. No other hue is used.

Sections with dark imagery, such as the hero and the site header, use the
`.hero-dark` class. That class keeps light text and a white button even when
the rest of the app is in light mode.

## 2. Typography

Inter Display is used for editorial headlines at weight 500 with tight
tracking. Use `.headline-fluid` for sizes from 32px to 60px. Inter is used for
body copy at 16px. Geist Mono is used for every ID, metric, table row,
timestamp, status label and unit. Muted data colour is `#999999` in dark mode
and `#666666` in light mode.

Fonts are woff2 files hosted locally in `public/fonts/` and preloaded in the
root layout.

## 3. Shape language

Buttons are square. They use `border-radius: 0`, the button surface token and
the button text token. Classes: `.btn-square`, `.btn-square-lg` and
`.btn-square-ghost`.

Status chips are pills. They use `border-radius: 100px`, the sunken surface,
a 6px status dot and 12px uppercase Geist Mono. Classes: `.v-chip` and the
React `<VChip>` component.

Cards are square. They use the card surface and an inset hairline ring.
Classes: `.card` and `.card-raised`.

Only status chips, status dots and the floating navigation bar may be round.

## 4. Icon discipline

All icons come from Lucide. No hand drawn SVG paths and no Unicode glyphs are
used as icons. The favicon is generated from Lucide icon data by
`scripts/generate-favicon.mjs`.

## 5. Shared components

`src/components/darktech/index.tsx` exports the canonical primitives.
`BrandMark` and `Wordmark` form the identity. `MarketingHeader` is absolute at
38px from the top with 56px horizontal padding, centered navigation and a
full screen mobile menu. `VChip` renders status pills. `TimelineBar` draws a
relative start and duration. `EventStreamCard` shows a trace sidebar beside a
span table. `MetricGrid` renders four border connected cells.

`src/components/aceternity/` contains two Aceternity inspired pieces adapted
to these tokens. `Sparkles` renders a configurable particle field behind
content using tsparticles and Motion. `MorphingHero` uses platform pills that
pop into the headline, a navigation bar that springs into a floating bar on
scroll, and a case studio mockup. Both respect reduced motion.
`SimpleFooterFourGrids` gives the landing page four link columns.

## 6. Accessibility

Every interactive element has a visible blue focus ring. Data tables include
a caption and column scopes. Status always appears as text plus a dot, never
as colour alone. Reduced motion disables animation. Mobile navigation is a
full screen dialog with a close control. Layouts are checked at 375, 768,
1024 and 1440px.
