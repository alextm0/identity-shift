---
name: anti-slop
description: What generated-looking UI and copy looks like in this app, and how to grade a screen. Read before touching UI or copy, and again before calling it done.
---

# Anti-slop

Every element earns its place by helping someone log a day or read their record. If removing it loses nothing, remove it.

## 1. Banned looks
- Glow, bloom, aurora, gradient text, glass blur, neon shadow, noise used as decoration.
- Pulsing or blinking dots, shimmer, anything that loops while idle (except `DotLoader`).
- Card inside a card. A border around every group. An icon in a tinted square above every heading.
- ALL CAPS labels, letter-spaced eyebrows, monospace labels, `//` or `[ ]` used as ornament.
- Text under 12px. Grey text that fails 4.5:1.
- Bold jump on selection, scale-up on hover, huge hero type inside the app.
- Three equal feature cards, fake dashboards, invented statistics, badges like READY or SYNCED.

## 2. Banned copy
- Sci-fi and military: audit protocol, neural, forensic, telemetry, matrix, module, core, system idle, initialize, trajectory.
- Cheerleading: Incredible!, Crushing it, You've got this. The app never praises without evidence.
- Marketing filler: seamless, unlock, elevate, supercharge, journey, organized bliss.
- Title Case In Headings, exclamation marks, em-dashes, "not X, but Y" constructions.

## 3. How copy works here
- Sentence case. Plain words. Say what happened and what to do next.
- Buttons are verbs: `Log today`, `Save my day`, `End experiment`.
- One word per thing: **experiment** (never sprint, in visible text), **promise**, **kept / not kept**, **log** a day, **Weekly review**, **Monthly review**, **Yearly review**, **Yearly plan**, **Manifesto**.
- Numbers stay literal: `4 of 7`, not `Great week!`.
- Errors name the problem and the fix.

## 4. Banned in source
`#14141F` `#0C0C12` `#1B1B2A` `#242436` `bg-blooms` `bloom-` `emerald-glow` `violet-glow` `focus-violet` `animate-pulse` `backdrop-blur` `tracking-widest` `uppercase` ` // ` in visible text, `text-white` `bg-white` `border-white` `bg-black` `text-black`, Tailwind palette colours (`emerald-500`, `slate-400`, …), `font-serif`, `text-[8px]`-`text-[11px]`, `Navigation Matrix` `Access Module` `Account Core` `Memory Bank Offline` `Neural trajectories` `System Controls` `System Idle` `Technical Audit of the Self` `Verify Identity`.

## 5. Grade every screenshot
Look at the picture, not the code. Each answer must be yes.
1. Can I tell in two seconds what this screen is for and what to press?
2. Is there exactly one loudest thing, and is it the right one?
3. Is every word readable, in light and in dark, including captions, ticks, placeholders and disabled buttons?
4. Is every group made by space or one hairline, with no box inside a box?
5. Do left edges line up? Is the space between groups larger than inside them?
6. Is nothing cut off, wrapped badly, overlapping, or hidden behind the phone bar?
7. Does every colour mean something?
8. Would each sentence survive being read aloud to a friend?
9. Would someone who uses the app every day be glad this changed?
