# Design system — Dark Tech

PrivGuard v2 uses a deliberately closed visual language. Every surface is black
or near-black; information is carried by typography, hairline rings and two
accent colours. There is no light theme.

## 1. Palette (closed)

| Token | Value | Use |
| --- | --- | --- |
| `--canvas` | `#000000` | Page background |
| `--surface` | `#0a0a0a` | Cards, panels, inputs |
| `--surface-sunken` | `#1f1f1f` | Status chips, subtle fills |
| `--ink` / `--ink-strong` | `#ededed` / `#ffffff` | Text |
| `--ink-muted` | `#999999` | Metadata, metrics labels |
| `--line` | `rgba(255,255,255,0.145)` | 1px card ring / dividers |
| `--brand` | `#52a8ff` | Active state, focus, progress focus |
| `--success` | `#62c073` | Pass / positive indicators |
| neutral error | `#ededed` | Fail / error chips |
| primary button | `#ffffff` on `#121212` | Brutalist CTA |

No other hue is permitted. The former terracotta/teal brand palette was removed.

## 2. Typography

- **Inter Display** — editorial headlines, weight 500, tracking `-1px` to `-3.36px`. Use `.headline-fluid` for `clamp(32px, 5vw, 60px)`.
- **Inter** — body copy at 16px.
- **Geist Mono** — every ID, metric, table row, timestamp, status label and unit. Muted data colour is `#999999`.

Fonts are self-hosted woff2 in `public/fonts/` and preloaded in the root layout.

## 3. Shape language

The contrast is intentional:

- **Buttons are square** — `border-radius: 0`, white background, `#121212` text. Class: `.btn-square` / `.btn-square-lg` / `.btn-square-ghost`.
- **Status chips are pills** — `border-radius: 100px`, `#1f1f1f` background, 6px status dot, 12px uppercase Geist Mono. Class: `.v-chip` or React `<VChip>`.
- **Cards are square** — `#0a0a0a` with an inset 1px `rgba(255,255,255,.145)` ring. Class: `.card` / `.card-raised`.
- Only the 6px status dot and the chip itself may be round.

## 4. Components

`src/components/darktech/index.tsx` exports the canonical primitives:

- `BrandMark` / `Wordmark` — Lucide `ShieldCheck` inside a square hairline tile with a single blue corner pixel.
- `MarketingHeader` — absolute at `top: 38px`, horizontal padding 56px at desktop, centered nav, `btn-square` CTA with `ArrowUpRight`; becomes a full-screen mobile menu under `md`.
- `VChip` — status pill with `pass | warn | fail | active | neutral`.
- `TimelineBar` — track with an absolutely positioned fill: `left` = start %, `width` = duration %, fill `rgba(255,255,255,.18)` or `#52a8ff` when focused.
- `EventStreamCard` — trace header chips, 240px scrollable event sidebar with status dots, and a SPAN / START / DURATION table where START is a `TimelineBar`.
- `MetricGrid` — four border-connected cells with 56px Geist Mono values, `-3.36px` tracking, unit and muted subline.

## 5. Landing structure

1. Absolute header over a `100svh` hero.
2. Hero image `public/hero-dark.jpg` (`object-fit: cover`) with the exact scrim: `linear-gradient(to top, rgba(0,0,0,0.76) 0%, rgba(0,0,0,0) 93.785%)`.
3. `.headline-fluid` headline, 752px max-width; 16px `#e7e7e7` subtext; large square CTA.
4. Bento feature grid: Regression, Failure Clustering, Version Replay.
5. Event Stream card.
6. Four-cell Metrics grid.

## 6. Icon discipline

All icons come from `lucide-react`. No hand-drawn SVG paths and no Unicode glyphs
(`→`, `✓`, `↗`) used as icons. The favicon is generated from Lucide icon data by
`scripts/generate-favicon.mjs`.

## 7. Accessibility

- Visible `#52a8ff` focus ring on every interactive element.
- All data tables include caption and `scope="col"`.
- Status is always text plus dot — never colour alone.
- `prefers-reduced-motion` disables animation.
- Mobile navigation is a full-screen dialog with close control.
- Responsive at 375 / 768 / 1024 / 1440px; no horizontal scroll on mobile.
