# Design system

Source of truth: `src/app/globals.css`, `src/app/layout.tsx`, and `src/lib/constants.ts`. Font files live in `public/fonts/`.

## 1. Typography

Three families, all self-hosted as woff2 — no system-default UI stack, no external font CDN.

| Role | Family | Weights present | Source | File names |
| --- | --- | --- | --- | --- |
| Display / headings | **Clash Display** | 600, 700 | Fontshare | `clash-display-600.woff2`, `clash-display-700.woff2` |
| Body / interface | **Satoshi** | 400, 500, 700 | Fontshare | `satoshi-400.woff2`, `satoshi-500.woff2`, `satoshi-700.woff2` |
| Numbers / codes | **JetBrains Mono** | declared `100 800` | SIL OFL | `jetbrains-mono-latin.woff2` |

Every `@font-face` uses `font-display: swap`. `layout.tsx` preloads `satoshi-400` and `clash-display-600` with `crossOrigin="anonymous"` to avoid a late heading swap.

Tailwind mappings in `@theme inline`:

```
--font-display: "Clash Display", "Satoshi", sans-serif;
--font-sans:    "Satoshi", sans-serif;
--font-mono:    "JetBrains Mono", monospace;
```

Rules:

- Headings (`h1`–`h4`) use `--font-display`, weight 600, `letter-spacing: -0.025em`, `line-height: 1.15`, colour `--ink-strong`.
- Body uses `--font-sans` at `0.9375rem` / line-height `1.6`, with antialiasing.
- Reference codes, aliases, counts, and timestamps use the `.numeric` utility: `--font-mono` + `font-variant-numeric: tabular-nums`.
- Do not introduce a fourth family without an ADR-level decision; the three-family set is the visual fingerprint.

## 2. Token architecture

Tokens are CSS custom properties in OKLCH, defined once in `:root`, overridden wholesale in `.dark`, then re-exported to Tailwind utilities through `@theme inline`. Components reference semantic names (`bg-canvas`, `text-muted`, `border-line`) — never raw hex or OKLCH values.

### Token groups

| Group | Light-mode examples | Purpose |
| --- | --- | --- |
| Surfaces | `--canvas`, `--surface`, `--surface-sunken`, `--surface-raised`, `--input-bg` | Page, card, input backgrounds |
| Text | `--ink`, `--ink-strong`, `--ink-muted`, `--ink-faint` | Four-level type hierarchy |
| Lines | `--line`, `--line-strong` | Borders and dividers |
| Brand / accent | `--brand`, `--brand-strong`, `--brand-soft`, `--brand-ink`, `--accent`, `--accent-soft` | Primary actions and highlights |
| Status | `--danger`, `--warning`, `--success`, `--info` (+ `*-soft`) | Findings, flags, concealment states |
| Focus | `--focus` | `:focus-visible` outline |
| Elevation | `--shadow-sm`, `--shadow-md`, `--shadow-lg` | Cards and raised surfaces |
| Radius | `--radius-sm` (0.5rem), `--radius-md` (0.75rem), `--radius-lg` (1rem), `--radius-xl` (1.375rem) | Consistent corner language |

The brand is a deep green (`oklch(0.46 0.09 168)` light / `0.74 0.11 168` dark); accent is warm amber; status colours are tuned per theme so `*-soft` backgrounds stay legible in both modes.

### Tone tokens (`constants.ts`)

`toneClasses` maps seven semantic tones to a consistent three-part class string:

```
neutral  → border-line        bg-sunken       text-muted
brand    → border-brand/25    bg-brand-soft   text-brand
accent   → border-accent/25   bg-accent-soft  text-accent
success  → border-success/25  bg-success-soft text-success
warning  → border-warning/25  bg-warning-soft text-warning
danger   → border-danger/25   bg-danger-soft  text-danger
info     → border-info/25     bg-info-soft    text-info
```

Use these for every badge/chip. Concrete mappings already defined:

- `statusConfig`: `DRAFT` neutral → `SUBMITTED` info → `UNDER_REVIEW` accent → `RESOLVED` success → `CLOSED` neutral.
- `concealmentConfig`: `NONE` neutral, `REQUESTED` warning (`clock`), `GRANTED` brand (`shield-check`), `DENIED`/`REVOKED` danger (`shield-off`).
- `moderationConfig`: `UNMODERATED` neutral, `PENDING` info, `APPROVED` success, `REJECTED` danger, `ESCALATED` warning.
- `flagConfig`: `SPAM` neutral, `DUPLICATE` info, `FALSE_REPORT` danger, `DISTRESS` warning, `UNSAFE_DISCLOSURE` danger, `NEEDS_REVIEW` accent, `OTHER` neutral.
- `findingSeverityConfig`: `INFO` info (0), `LOW` neutral (1), `MEDIUM` warning (2), `HIGH` accent (3), `CRITICAL` danger (4).

Icons come from `lucide-react` and must be decorative (`aria-hidden="true"`) when adjacent to a text label.

## 3. Brand mark and icon discipline

- Every icon in the product comes from **Lucide** (`lucide-react`). There are no hand-drawn SVG paths and no Unicode glyphs used as icons (`→`, `✓`, `↗` are always `<ArrowRight />`, `<Check />`, `<ExternalLink />`).
- The brand lockup is composed from two Lucide icons: `ShieldCheck` (verification and protection) inside a brand tile, with a `LockKeyhole` badge (confidentiality) overlapping its lower-right edge. The wordmark pairs Clash Display with a mono `PRIVACY INTELLIGENCE` descriptor.
- The landing hero artwork is an icon constellation — `ShieldCheck`, `LockKeyhole`, `ScanSearch`, `Gavel`, `Scale` — on a dot-grid with concentric rings. It communicates "private by design, supervised by people" without stock imagery or invented vector art.
- `public/icon.svg` is generated from Lucide's own icon data by `node scripts/generate-favicon.mjs`, so the favicon and the in-app mark stay visually consistent.

## 4. Component rules

Layer | Class | Rule
--- | --- | --- |
`@layer base` | global `*` border colour, `html` smooth scroll, `body` typography, heading typography, `:focus-visible`, `::selection`, form font inheritance, checkbox/radio accent | Keep minimal; no component-specific selectors here |
`@layer components` | `.card`, `.card-raised`, `.input`, `.label`, `.help`, `.numeric`, `.hairline`, `.dot-grid`, `.skeleton` | Reuse rather than reimplement; extend with variants via Tailwind utilities |
`@layer utilities` | `.text-balance`, `.text-pretty` | Use for headings and long prose respectively |

Specific behaviours:

- `.input` has a 200 ms `transition-colors`, hover border `--line-strong`, focus border `--brand` + `0 0 0 3px var(--brand-soft)`, and `aria-invalid="true"` switches the border to `--danger`. Always set `aria-invalid` on failed fields.
- `.card` uses `--radius-lg`, `border-line`, `bg-surface`, `--shadow-sm`; `.card-raised` uses `bg-raised` and `--shadow-md`.
- `.skeleton` uses `animate-pulse` + `bg-sunken` — but see reduced-motion below.
- `.hairline` is a 1px gradient from `--line` to transparent; `.dot-grid` is a 24px radial dot pattern in `--line-strong`.
- Primary buttons in `error.tsx`/`not-found.tsx` follow the pattern `bg-brand text-brand-ink hover:bg-brand-strong` with `--radius-sm`.
- No inline colour literals in components. If a value is missing, add a token in `globals.css` first.

## 5. Accessibility

- **Focus:** `:focus-visible` gives a 2px `--focus` outline with 2px offset. Never remove it for aesthetics. `.input:focus` deliberately sets `outline: none` but compensates with a 3px `--brand-soft` ring — keep that compensation when overriding.
- **Reduced motion:** the `@media (prefers-reduced-motion: reduce)` block forces `animation-duration` and `transition-duration` to `0.01ms`, `animation-iteration-count: 1`, and `scroll-behavior: auto` on all elements and pseudo-elements. Any new animation must remain meaningful when effectively disabled — convey state with text/colour, not motion alone.
- **Print:** `@media print` hides `.no-print` and forces white background / black text. Report-export views should mark navigation and controls `no-print`.
- **Semantics:** pair visible labels (`.label`) with inputs, mark decorative icons `aria-hidden`, use `aria-invalid` for validation, and keep the existing page copy style: plain language, short sentences, no jargon (a v1 usability requirement).
- **Contrast target:** WCAG 2.2 AA (4.5:1 body text). Verify new token pairs with a real contrast tool in **both** themes; OKLCH values are tuned, not guaranteed. *(planned: automated contrast check in CI.)*
- **Zoom / viewport:** `layout.tsx` sets `width=device-width, initial-scale=1` and `-webkit-text-size-adjust: 100%`; do not disable user zoom.

## 6. Dark mode

- `layout.tsx` injects a tiny inline script before paint:
  ```js
  var stored = localStorage.getItem('pg-theme');
  var dark = stored === 'dark' || (!stored && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  ```
  It is wrapped in `try/catch`, and `<html>` uses `suppressHydrationWarning` because the class is set client-side.
- `globals.css` declares `@custom-variant dark (&:where(.dark, .dark *))`, so `dark:` utilities follow the html class.
- `.dark` flips `color-scheme` and redefines every token: dark canvas (`oklch(0.15 0.012 220)`), lighter ink, lower-chroma brand/accent, and strengthened shadows.
- `viewport.themeColor` declares `#f8f7f3` for light and `#0f1216` for dark.
- Theme toggle components exist at `src/components/ui/theme-toggle.tsx` and `src/components/app/theme-toggle.tsx`. They must write `pg-theme` and toggle the same `dark` class — do not add a second storage key. Decorative icons are marked `aria-hidden`; preserve the visible focus ring.
- Never render sensitive report text in a `themeColor`, metadata description, or anything else that leaks into a browser chrome preview.
