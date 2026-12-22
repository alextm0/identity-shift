---
name: diri-design-system
description: Design tokens, themes, type, motion and interaction rules for Identity Shifter's UI. Read before touching any .tsx or .css file.
---

# Design system

The look is inspired by [Diri](https://github.com/cristicretu/diri): quiet neutral surfaces, one hairline, regular-weight text, fast springs, and themes the person can change. Diri's source is AGPL-3.0 and this repository is not, so **never copy or translate code from it**. Build from this document. The values below are design facts (colours, sizes, durations); the community palettes are Rosé Pine, Catppuccin, Tokyo Night, Nord and Gruvbox.

## 1. Rules that always hold

1. Colour comes from CSS variables only. No hex, `white/…`, `black/…` or Tailwind palette colours in components.
2. Text on every surface: `--ink` at least 7:1, `--ink-secondary` and `--ink-muted` at least 4.5:1. Button label on button at least 4.5:1. Accent and status marks at least 3:1.
3. Status colours carry meaning only: `--status-active` = kept, logged, done. `--status-waiting` = needs attention. `--status-danger` = destructive or an error. Never decoration, never the only signal (add a word or an icon).
4. Selected items never change weight. Selection is a fill (`--fill-active`) plus `--ink`.
5. One surface level per section. A card never contains another bordered card: use space and one hairline.
6. One primary button per screen.

## 2. Tokens

### Surfaces (level: use)
| | Use | Neutral dark | Neutral light |
|---|---|---|---|
| 0 | frame, sidebar, page behind the sheet | `#0F0F10` | `#F2F2F4` |
| 1 | the sheet that holds the page | `#161617` | `#FFFFFF` |
| 2 | card, input, bubble | `#1E1E20` | `#F7F7F9` |
| 3 | popover, phone bar, tooltip on chart | `#252528` | `#FFFFFF` |
| 4 | select list | `#2C2C30` | `#FFFFFF` |
| 5 | dialog, palette, editor (always opaque) | `#1B1B1D` | `#FFFFFF` |
| 6 | raised control inside 3-5 | `#343438` | `#FFFFFF` |
| 7 | highest | `#404045` | `#FFFFFF` |

### Neutral ink, lines, fills
| Token | Dark | Light |
|---|---|---|
| ink / secondary / muted | `#F5F5F7` / `#BDBDC2` / `#8E8E93` | `#111111` / `#48484D` / `#63636A` |
| border / border-strong | white 9% / 17% | black 8.5% / 16% |
| fill hover / active / pressed | white 6% / 11% / 15% | black 5.5% / 9.5% / 13% |
| primary bg / fg | `#F5F5F7` / `#0F0F10` | `#171717` / `#FFFFFF` |
| focus ring | white 30% | black 24% |
| backdrop | black 62% | black 24% |
| tooltip bg / fg | `#2A2A2E` / `#F5F5F7` | `#171717` / `#FAFAFA` |
| status active / waiting / danger | `#4ADE80` / `#FBBF24` / `#F87171` | `#15803D` / `#B45309` / `#C22F2F` |
| link | `#75B8FC` | `#1F70DB` |

A focus ring must also reach 3:1 against its surface, so controls draw it as a solid 2px `--focus-ring-solid`.

### Community presets (s0 s1 s2 s3 s5, ink secondary muted, accent active waiting)
| | surfaces 0,1,2,3,5 | ink, secondary, muted | accent, active, waiting |
|---|---|---|---|
| Rosé Pine dark | 13111D 191724 211F30 28253A 1E1C2C | E6E4F7 B6B2CE 8E89A8 | EBBCBA 9CCFD8 F6C177 |
| Rosé Pine light (Dawn) | EFE6DE FAF4ED FFFAF3 FFFAF3 FAF4ED | 454063 5B5678 696484 | B4637A 286983 EA9D34 |
| Catppuccin dark (Mocha) | 13131E 1A1B29 242537 2D2E42 202132 | D6DEF8 AEB6D4 8A90AA | B4BEFE A6E3A1 F9E2AF |
| Catppuccin light (Latte) | E4E7EE EFF1F5 F8F9FB FFFFFF F6F7FA | 3A3D54 51546C 61657C | 7287FD 40A02B DF8E1D |
| Tokyo Night dark | 12131A 181A25 212436 282D42 1D2030 | CBD5FA A4AFD8 818CB6 | 7AA2F7 9ECE6A E0AF68 |
| Tokyo Night light | D8DADF E6E7EC F0F1F6 F7F8FC EFEFF4 | 292F47 424761 565C76 | 2E7DE9 587539 8C6C3E |
| Nord dark | 1C2028 242934 2E3543 374050 292F3C | EFF2F7 C4CDE0 96A3BC | 88C0D0 A3BE8C EBCB8B |
| Nord light | E3E7EF ECEFF4 F6F8FA FFFFFF F3F6FA | 242A35 3F485A 56627A | 5E81AC 739360 C9973E |
| Gruvbox dark | 17191A 202020 2A2827 34312F 252322 | EFE1BD C7B89C 9F907E | D79921 B8BB26 FABD2F |
| Gruvbox light | E8D8B0 FBF1C7 FBF6DC FDF9E8 F6ECC9 | 302C2A 504740 645A50 | B57614 79740E D79921 |

- Levels 4, 6 and 7 reuse s3. Lines, fills and tooltip come from the preset's ink at the neutral percentages (tooltip bg = s3).
- Primary bg = accent. Primary fg = s0 in dark, white in light. Focus ring = accent at 40% dark, 35% light.
- `tintSurfaces: false`: keep neutral surfaces, ink, lines; use the preset's accent and status colours; active fill = accent at 14% dark, 13% light.
- The table is the authentic palette. **The contrast floors win over it**: when a value misses a floor, move only its OKLCH lightness, as little as possible.

### Custom themes
- A seed: mode, 1-3 points on a canvas (`x` = hue 0..1, `y` = 0 vivid .. 1 grey; chroma = (1 - y) × 0.24; shown at lightness 0.72), intensity, grain, clear, harmony, mirror. Defaults for a new one: intensity .55, grain .3, clear .3.
- Surfaces keep the neutral ladder's lightness and take the first point's hue. Level 0 takes the second point's. Tint chroma = min(c, .20) × intensity × (.30 dark, .24 light). Lightness shifts by (+.035 dark, -.05 light) × intensity × min(1, c / .10).
- Accent: start at L .80 dark / .54 light, chroma up to .22, then fit: 4.5:1 with its label, 3:1 on levels 0-2.
- Ink starts at L .955 / .82 / .70 dark and .24 / .42 / .52 light, chroma min(c, .2) × .07 × intensity, then fit to the floors on all eight surfaces and on selected rows.
- Status: hue 150 (active), 75 (waiting), 25 (danger), chroma .15-.16, fit to 3:1 (4.5:1 where used as text).
- Harmony offsets: analogous 30°, complementary 180° (150° with three dots), split 150°, triadic 120°; a third dot mirrors the second. Secondary chroma = lead × (1.0 analogous, .85 triadic, .8 others), at most 90% of what sRGB shows at that hue.
- Frame alpha = .97 - .57 × clear. Grain strength = grain × (.10 dark, .08 light).

### Shape, size, shadow
- Radius: 6 small control, 8 control and row, 10 menu, 14 sheet, dialog and card. Pills only for chips, the primary marketing button and the hover pill.
- Density: default control 36, row 36, pad 14, gap 8, icon 16. Compact 28, 30, 10, 6, 14. **On touch screens controls are at least 44px tall**, whatever the density.
- Shadow 1 (card lift) dark `0 4px 14px rgb(0 0 0/.26)`, light `0 3px 12px rgb(0 0 0/.04), 0 1px 2px rgb(0 0 0/.03)`.
- Shadow 2 (popover) dark `0 8px 20px /.42, 0 1px 4px /.22`, light `0 6px 20px /.08, 0 1px 4px /.04`.
- Shadow 3 (dialog, palette) dark `0 14px 32px /.56, 0 2px 6px /.28`, light `0 12px 30px /.11, 0 2px 5px /.05`.
- Most sections need no card at all: a title, then rows split by hairlines.

## 3. Type

Inter for everything. JetBrains Mono only for keyboard hints and ids. No serif. Weights 400, 500, 600.

| Class | Size / line | Weight | Use |
|---|---|---|---|
| `diri-display` | 25/33 (phone 24/31) | 600, -0.015em | page title, one per screen |
| `diri-title` | 17/24 | 600 | section title |
| `diri-subtitle` | 15/21 | 500 | row title |
| `diri-body` | 15/23 | 400 | text |
| `diri-caption` | 13/18 | 400 | supporting text, labels |
| `diri-micro` | 12/16 | 400 | chart ticks, keyboard hints. Nothing smaller exists |

Numbers that line up or change: `tabular-nums`. Text columns stay under 65 characters. Inputs use 16px on phones so iOS does not zoom.

## 4. Motion

- Springs are critically damped (no overshoot). Durations: hover .14, opacity .11, fast .16, sheet .28, modal in .22, modal out .14.
- Ease for CSS: `cubic-bezier(.16, 1, .3, 1)`; colour changes 140ms, theme crossfade 180ms.
- Hover in a list is **one** pill that glides between rows. It appears in place on first entry and fades on leave. Hover pill is `--fill-hover`; the selected row keeps its own `--fill-active`.
- Press: scale .97. Nothing grows on hover.
- Motion shows where something came from or went. No loops except `DotLoader`. No entrance animation on page load.
- Reduced motion: no movement, no crossfade. Everything still works.
- Loader: 3×3 dots, 1.1s cycle, phases `0 .7 1.4 / 4.9 2.8 2.1 / 4.2 3.5 2.8` radians.

## 5. Layout and components

- **Shell**: level 0 frame. Sidebar 220px (64px collapsed). The page sits on a level 1 sheet inset 8px with a 14px radius and one hairline. On a phone the sheet is full-bleed and the bar is docked at the bottom, level 3, one hairline on top.
- **Page**: title, one line of context, then content. Max width 672px for reading and forms, 960px where there are charts or tables. Left aligned.
- **Palette (⌘K)**: 600px wide, level 5, 14px radius. Header 48px: search field, `esc` chip, back button on sub pages. Rows 36px (44px on touch), up to 9 visible. One highlighted row shared by arrows and pointer. Pages: root, settings, themes. Page change 140ms fade with a 12px shift. Backspace in an empty field, `⌘[` or Escape goes back and restores the earlier query and row. Theme rows preview live; Enter or click saves once; leaving any other way restores the saved theme.
- **Theme editor**: 340px panel, padding 16, level 5, shadow 3, no dimmed backdrop. Name, canvas 184px tall, dots 18px, a row with minus / mode / plus, sliders Intensity, Grain, Transparency (24px tall), then Delete, Cancel, Done. On a phone it docks to the bottom.
- **Dialog**: level 5, `--border-strong`, shadow 3, backdrop. Title says what happens; the button repeats the verb.
- **Overlays**: Escape and outside click close only the top one; focus returns to what opened it.
- **Empty state**: one sentence that says what is missing, one button that fixes it.
- **Charts**: colours only from `useChartTheme()`. Hairline grid, 12px muted ticks, opaque level 3 tooltip, legend only for two or more series.
