---
name: diri-design-system
description: Use when implementing themes, surface hierarchy, typography, spring animations, hover pills, command palettes, dialogs, forms, charts, or layout chrome in Identity Shift.
---

# Diri Design System Reference

**REQUIRED COMPLEMENTARY SKILL:** Use `anti-slop` before shipping any UI screen.

This skill encodes the exact color tokens, surface elevation ladder, OKLCH theme derivation rules, typography scale, critically damped spring physics, and headless interaction invariants ported from `cristicretu/diri` (`fluid_system.odin`, `themes.odin`, `theme_harmony.odin`, `theme_editor.odin`, `Motion.swift`, `OdinTheme.swift`, `ui_behavior.odin`, `website/style.css`, and `docs/images/unified-palette/README.md`) for Next.js 16, React 19, Tailwind CSS v4, Radix UI, Framer Motion 12, and Recharts 3.

---

## 1. Achromatic Surface Elevation Ladder & Inset Workspace Layout

The app uses a calm outer frame (`--surface-0`) holding an inset rounded workspace sheet (`--surface-1`). Popovers, dropdowns, and dialogs step cleanly up the elevation ladder. Dialogs and the command palette (`--surface-5`) are **100% opaque** so underlying text never bleeds through.

### Neutral Tokens (Default Preset)

| Token | Dark | Light | Role |
| :--- | :--- | :--- | :--- |
| `--surface-0` | `#0F0F10` | `#F2F2F4` | Outer app frame, desktop sidebar |
| `--surface-1` | `#161617` | `#FFFFFF` | Inset floating workspace sheet (`rounded-[14px]`, 1px `--border`) |
| `--surface-2` | `#1E1E20` | `#F7F7F9` | Raised cards, inputs, code/quote bubbles |
| `--surface-3` | `#252528` | `#FFFFFF` | Popovers, dropdowns, tooltips. The floating phone tabs use it as glass (`diri-glass`) |
| `--surface-4` | `#2C2C30` | `#FFFFFF` | Nested select menus |
| `--surface-5` | `#1B1B1D` | `#FFFFFF` | **Opaque** dialogs & `⌘K` command palette |
| `--surface-6` | `#343438` | `#FFFFFF` | High-elevation accents |
| `--surface-7` | `#404045` | `#FFFFFF` | Highest elevation layer |
| `--ink` | `#F5F5F7` | `#111111` | Primary text (>= 7:1 contrast) |
| `--ink-secondary` | `#BDBDC2` | `#48484D` | Secondary body copy (>= 4.5:1) |
| `--ink-muted` | `#8E8E93` | `#63636A` | Captions, metadata, placeholders (>= 4.5:1) |
| `--primary-bg` | `#F5F5F7` | `#171717` | Primary button fill |
| `--primary-fg` | `#0F0F10` | `#FFFFFF` | Label on primary button (>= 4.5:1) |
| `--status-active` | `#4ADE80` | `#15803D` | Completed / active state (>= 3:1 dot, 4.5:1 text) |
| `--status-waiting` | `#FBBF24` | `#B45309` | Attention / in-progress warning |
| `--status-danger` | `#F87171` | `#DC2626` | Error / destructive / mismatch |
| `--link` | `#75B8FC` | `#1F70DB` | Links & keyboard focus reference |
| `--border` | `rgba(255,255,255,0.09)` | `rgba(0,0,0,0.085)` | Primary 1px hairline |
| `--border-strong` | `rgba(255,255,255,0.17)` | `rgba(0,0,0,0.16)` | Interactive / popover / sheet border |
| `--fill-hover` | `rgba(255,255,255,0.06)` | `rgba(0,0,0,0.055)` | Fluid hover gliding capsule |
| `--fill-active` | `rgba(255,255,255,0.11)` | `rgba(0,0,0,0.095)` | Selected row / active nav capsule |
| `--fill-pressed` | `rgba(255,255,255,0.15)` | `rgba(0,0,0,0.13)` | Pressed control fill |
| `--backdrop` | `rgba(0,0,0,0.62)` | `rgba(0,0,0,0.24)` | Modal scrim (never used on live Theme Editor) |

> **Tonal hairlines rule:** On tinted presets and custom OKLCH themes, derive `--border`, `--border-strong`, `--fill-hover`, and `--fill-pressed` from `--ink` alpha veils (`0.09 / 0.17 / 0.06 / 0.15` dark; `0.085 / 0.16 / 0.055 / 0.13` light) — never muddy saturated accent outlines.

### Calibrated 3-Tier Shadows & Concentric Radii

- **Tier 1 (card / composer lift):**
  - Dark: `0 4px 14px rgba(0, 0, 0, 0.26)`
  - Light: `0 3px 12px rgba(0, 0, 0, 0.04), 0 1px 2.5px rgba(0, 0, 0, 0.03)`
- **Tier 2 (popover / dropdown / tooltip):**
  - Dark: `0 8px 20px rgba(0, 0, 0, 0.42), 0 1px 4px rgba(0, 0, 0, 0.22)`
  - Light: `0 6px 20px rgba(0, 0, 0, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04)`
- **Tier 3 (dialog / command palette):**
  - Dark: `0 14px 32px rgba(0, 0, 0, 0.56), 0 2px 6px rgba(0, 0, 0, 0.28)`
  - Light: `0 12px 30px rgba(0, 0, 0, 0.11), 0 2px 5px rgba(0, 0, 0, 0.05)`
- **Concentric radii:** `outerRadius = innerRadius + padding`. Example: a `rounded-[14px]` panel with `p-1.5` (`6px`) wraps `rounded-[8px]` inner controls.

---

## 2. Six Built-In Themes + Custom OKLCH Engine + Harmonies

Every preset supports **both** Dark and Light modes plus `tintSurfaces: boolean`:
- `tintSurfaces: false`: Neutral surfaces (`#0F0F10..#2C2C30` / `#F2F2F4..#FFFFFF`) with theme accent on primary buttons, active pill tint (`14%` dark / `13%` light), and focus ring (`35%`).
- `tintSurfaces: true`: Authentic theme-tinted surfaces (`s0..s5`), theme ink ladder, and tonal ink hairlines.

### Exact Hand-Tuned Preset Hex Table (`fluid_system.odin`)

| Preset (`id`) | Mode | `s0` | `s1` | `s2` | `s3` | `s5` | `text` | `sub` | `muted` | `accent` | `active` | `waiting` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `dusk` (default) | Dark | `#0F0B1E` | `#151029` | `#1F1938` | `#292247` | `#1B1532` | `#F4F2FD` | `#C3BDE2` | `#9D96C2` | `#A78BFA` | `#4ADE80` | `#FBBF24` |
| `dusk` (default) | Light | `#E8E4F8` | `#FBFAFF` | `#F3F0FD` | `#FFFFFF` | `#FFFFFF` | `#1C1637` | `#494268` | `#635C84` | `#6D3BE0` | `#15803D` | `#B45309` |
| `neutral` | Dark | `#0F0F10` | `#161617` | `#1E1E20` | `#252528` | `#1B1B1D` | `#F5F5F7` | `#BDBDC2` | `#8E8E93` | `#F5F5F7` | `#4ADE80` | `#FBBF24` |
| `neutral` | Light | `#F2F2F4` | `#FFFFFF` | `#F7F7F9` | `#FFFFFF` | `#FFFFFF` | `#111111` | `#48484D` | `#63636A` | `#171717` | `#15803D` | `#B45309` |
| `rose-pine` | Dark | `#13111D` | `#191724` | `#211F30` | `#28253A` | `#1E1C2C` | `#E6E4F7` | `#B6B2CE` | `#8E89A8` | `#EBBCBA` | `#9CCFD8` | `#F6C177` |
| `rose-pine` | Light | `#EFE6DE` | `#FAF4ED` | `#FFFAF3` | `#FFFAF3` | `#FAF4ED` | `#454063` | `#5B5678` | `#696484` | `#B4637A` | `#286983` | `#EA9D34` |
| `catppuccin` | Dark | `#13131E` | `#1A1B29` | `#242537` | `#2D2E42` | `#202132` | `#D6DEF8` | `#AEB6D4` | `#8A90AA` | `#B4BEFE` | `#A6E3A1` | `#F9E2AF` |
| `catppuccin` | Light | `#E4E7EE` | `#EFF1F5` | `#F8F9FB` | `#FFFFFF` | `#F6F7FA` | `#3A3D54` | `#51546C` | `#61657C` | `#7287FD` | `#40A02B` | `#DF8E1D` |
| `tokyo-night` | Dark | `#12131A` | `#181A25` | `#212436` | `#282D42` | `#1D2030` | `#CBD5FA` | `#A4AFD8` | `#818CB6` | `#7AA2F7` | `#9ECE6A` | `#E0AF68` |
| `tokyo-night` | Light | `#D8DADF` | `#E6E7EC` | `#F0F1F6` | `#F7F8FC` | `#EFEFF4` | `#292F47` | `#424761` | `#565C76` | `#2E7DE9` | `#587539` | `#8C6C3E` |
| `nord` | Dark | `#1C2028` | `#242934` | `#2E3543` | `#374050` | `#292F3C` | `#EFF2F7` | `#C4CDE0` | `#96A3BC` | `#88C0D0` | `#A3BE8C` | `#EBCB8B` |
| `nord` | Light | `#E3E7EF` | `#ECEFF4` | `#F6F8FA` | `#FFFFFF` | `#F3F6FA` | `#242A35` | `#3F485A` | `#56627A` | `#5E81AC` | `#739360` | `#C9973E` |
| `gruvbox` | Dark | `#17191A` | `#202020` | `#2A2827` | `#34312F` | `#252322` | `#EFE1BD` | `#C7B89C` | `#9F907E` | `#D79921` | `#B8BB26` | `#FABD2F` |
| `gruvbox` | Light | `#E8D8B0` | `#FBF1C7` | `#FBF6DC` | `#FDF9E8` | `#F6ECC9` | `#302C2A` | `#504740` | `#645A50` | `#B57614` | `#79740E` | `#D79921` |

### Custom OKLCH Derivation (`themes.odin`)

- Canvas mapping: `x ∈ [0, 1]` -> hue `x * 360°`; `y ∈ [0, 1]` -> chroma `(1 - y) * 0.24` (top vivid, bottom grey) at canvas lightness `L = 0.72`.
- Up to `3` color points (`pts[0]` = lead/accent + sheet, `pts[1]` = outer frame/sidebar, `pts[2]` = tertiary chart/syntax hue).
- Sliders: `intensity ∈ [0, 1]` (default `0.55`), `grain ∈ [0, 1]` (default `0.3`, static overlay opacity `grain * (dark ? 0.10 : 0.08)`), `clear ∈ [0, 1]` (default `0.3`, frame alpha `0.97 - 0.57 * clear`; sheet gains opacity to keep content readable).
- Binary-search `contrastFit` in OKLCH guarantees:
  - `primary_bg` vs `primary_fg`: `>= 4.5:1`
  - `primary_bg` vs surfaces `0..2`: `>= 3.0:1`
  - `text` vs surfaces `0..7` and composited active rows: `>= 7.0:1`
  - `text_secondary` and `text_muted` vs surfaces `0..7` and composited active rows: `>= 4.5:1`
  - `status_active` (`h=150°`) and `status_waiting` (`h=75°`) vs surfaces `0..2`: `>= 3.0:1`
  - `link` and `tok.*` (chart/syntax tokens) vs surfaces `1..2`: `>= 4.5:1`

### Harmonies & Auto-Naming (`theme_harmony.odin`)

- **Harmonies** (hue offsets from lead `pts[0]`, scaled chroma capped at 90% of sRGB gamut at `L = 0.72`):
  - `analogous`: `+30°` (2 dots), `±30°` (3 dots), chroma factor `1.0`
  - `complementary`: `180°` (2 dots), `±150°` (3 dots — split), chroma factor `0.8`
  - `split`: `150°` (2 dots), `±150°` (3 dots), chroma factor `0.8`
  - `triadic`: `120°` (2 dots), `±120°` (3 dots), chroma factor `0.85`
  - Mirror flips sign of offset. Dragging lead rotates the whole harmony; releasing a secondary snaps to nearest harmony.
- **Auto-naming:** Deterministic 12-bucket hue nouns (`Rose/Blush/Heather` … `Fuchsia/Orchid/Plum`) paired with 12 light words (`bloom`…`petal`) or dark words (`velvet`…`wine`) based on `pts[1]` hue and theme mode.
- **Oklab crossfade:** Non-drag theme changes crossfade smoothly over `180ms` using CSS transitions on color tokens (where supported, Oklab `color-mix`). Live drag inside the Theme Editor updates instantly with zero transition lag; `prefers-reduced-motion: reduce` disables crossfade.

---

## 3. Typography & Two-Step Density Ladder

- **6-Role Sentence-Case Scale**, as on the iPhone. Font: `-apple-system` (San Francisco) first, Inter elsewhere. Compact density shrinks only the desktop sizes.

| Role | Phone (< 768px) | Desktop | Weight |
| :--- | :--- | :--- | :--- |
| `Display` (page title) | `34 / 41px` | `28 / 34px` | 700 |
| `Title` | `20 / 25px` | `17 / 24px` | 600 |
| `Subtitle` | `17 / 22px` | `15 / 21px` | 400 |
| `Body` | `17 / 23px` | `14.5 / 22px` | 400 |
| `Caption` | `13 / 18px` | `12.5 / 18px` | 400 |
| `Micro` | `12 / 16px` | `11.5 / 16px` | 400 |

- **Two-Step Density (`data-density="default" | "compact"`):**
  - Default: `control-h: 36px`, `row-h: 35px`, `pad-x: 14px`, `gap: 8px`, `icon: 14px`
  - Compact: `control-h: 28px`, `row-h: 29px`, `pad-x: 10px`, `gap: 6px`, `icon: 12px`
- **Zero bold on selected items:** Active navigation rows, command palette rows, and list selections stay `font-weight: 400` (or `500` matching their unselected weight). Communicate selection via `--fill-active` capsule and `--ink` color so text widths never shift.
- **Tabular numerals:** Every score, streak, percentage, ratio, countdown, date column, and chart axis uses `tabular-nums`.
- **Monospace discipline:** Use `font-mono` ONLY for numeric tabular readouts, keyboard hints (`⌘K`, `esc`), and technical IDs (user ID, code).

---

## 4. Critically Damped Spring Motion & Fluid Hover

Ported from `themes.odin` (`SPRING_SETTLE = 8.0`) and `Motion.swift`:

- **Analytical critically damped springs** (`bounce = 0` means fast arrival, zero overshoot, bounded between targets under arbitrary mid-flight reversal, frame-rate independent across 30/60/120/240Hz):
  - `SPRING_HOVER`: `{ type: 'spring', visualDuration: 0.14, bounce: 0 }` (Fluid Hover pill glide)
  - `SPRING_FAST`: `{ type: 'spring', visualDuration: 0.16, bounce: 0 }` (micro state, toggles, indicators)
  - `SPRING_SHEET`: `{ type: 'spring', visualDuration: 0.28, bounce: 0 }` (sidebar collapse, accordions, drawers, wizard steps)
  - `SPRING_MODAL_OPEN`: `{ type: 'spring', visualDuration: 0.32, bounce: 0.08 }`
  - `SPRING_MODAL_CLOSE`: `{ type: 'spring', visualDuration: 0.18, bounce: 0 }`
  - `EASE_DIRI`: `[0.16, 1, 0.3, 1]` (`140ms` CSS easing for button press `active:scale-[0.97]`)
- **Fluid Hover (`FluidHoverList`):**
  - Exactly ONE gliding capsule pill per nav/list container.
  - **Snap-on-first-entry rule:** When `opacity < 0.05` (no pill visible yet), snap immediately to the hovered item's rect so the pill never flies in from `(0, 0)`.
  - On moving to a sibling item, spring `x, y, width, height` smoothly with `SPRING_HOVER`.
  - On pointer leave, fade `opacity` to `0` over `110ms`.
- **3×3 Dot Loader (`DotLoader`):**
  - 9 rounded square dots in a 3×3 grid with phases `[0, 0.7, 1.4, 4.9, 2.8, 2.1, 4.2, 3.5, 2.8]`, `1.1s` wave cycle, `opacity = 0.18 + 0.82 * (0.5 + 0.5 * sin(t - phase * 0.85))²`.
  - Renders static under `prefers-reduced-motion: reduce`.
- **Reduced Motion:** Root `<MotionConfig reducedMotion="user">` + global CSS `@media (prefers-reduced-motion: reduce)` rule collapsing durations/transitions to zero.

---

## 5. Headless Interaction Invariants (`ui_behavior.odin` & Unified `⌘K` Palette)

- **Overlay stack & dismiss:** Pressing `Escape` or clicking outside pops ONLY the topmost overlay (nested modal/popover/palette) and restores focus to the triggering element.
- **Single authoritative roving index:** Inside menus, dropdowns, and the `⌘K` command palette, keyboard arrows (`ArrowUp`/`ArrowDown`/`Home`/`End`) and pointer hover write to the **exact same `activeIndex`** state — zero double-highlighting ever.
- **Unified `⌘K` Palette geometry:** `600px` max-width opaque `--surface-5` sheet, `48px` search header with inline `esc` chip and `<` back button for subpages, `36px` rows (up to 9 visible on Root/Themes, contracts to 2 on Settings). `Backspace` on an empty query or `Escape`/`⌘[` returns to the previous page and restores its query + selection.
- **Transient theme preview isolation:** Moving through `Color theme...` via keyboard or hover applies a transient preview override separate from saved preferences. `Enter` or click commits once to storage. `Escape`, Back, page switch, or click-outside discards the preview and restores the persisted theme.
- **Keyboard focus rings:** `:focus-visible` shows `2px solid var(--focus-ring)` with `offset: 2px`; pointer clicks do not display focus rings.
- **Theme Editor:** Floating `340px` panel (`--surface-5`, Tier 3 shadow) with **no backdrop dimming** so the live app visibly recolors behind it as you drag OKLCH dots. Controls top-to-bottom: Name field (auto-named until edited) → OKLCH canvas (1–3 draggable dots, active dot stays 1:1 under pointer and lifts above siblings) → `− [Auto | Light | Dark] +` → three semantic sliders (Intensity, Grain, Transparency) → `Delete / Cancel / Done`.

---

## 6. Charts, Canvas & Third-Party Surfaces

- **Recharts:** Read `var(--chart-1..4)`, `var(--ink-muted)`, `var(--border)`, and `var(--surface-3)` via a shared theme-chart hook/CSS variables so axes, grids, bars, areas, and tooltips automatically adapt across Light, Dark, all 6 presets, and Custom OKLCH themes.
- **Custom SVG / Canvas (`WheelOfLife`, `SignaturePad`):** Never hardcode `#FFFFFF` or `#000000` ink; read resolved CSS variables from `getComputedStyle(document.documentElement)` (and re-read when `data-theme` / `data-mode` / custom theme revision changes).
- **Neon Auth (`.account-view-wrapper`):** Map every Neon Auth UI card, heading, input, label, and button to semantic `--surface-*`, `--ink*`, `--border`, and `--primary-*` tokens so Light and Dark modes match natively.
