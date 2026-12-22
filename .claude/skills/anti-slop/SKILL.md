---
name: anti-slop
description: Use when building, restyling, reviewing, or auditing any user-facing UI, page, layout, component, chart, empty state, modal, tooltip, or UI copy in Identity Shift, and before shipping any generated screen.
---

# LLM UI Smells & How to Avoid Them

> *"The worst thing you can have in cinema is an unmotivated camera move. If you're panning across a scene, you better be following something moving through it, and that thing must have importance to the story. Otherwise, it's just 'Look at me, I'm a director' bullshit. A dolly-zoom that doesn't convey vertigo is just a director showing off a trick."*

The exact same sickness has infected AI-generated software. LLMs constantly inject the digital equivalent of unmotivated camera moves: scroll parallax for the sake of parallax, ambient glowing purple orbs, glassmorphism blur filters, and gratuitous metadata eyebrows.

This guide outlines why models generate UI slop, catalogues the loudest smells, provides practical rules for building restrained, human-grade interfaces, and bans the specific slop patterns found in Identity Shift.

---

## 1. The Core Philosophy: The Motivated Move

In filmmaking, camera placement, lighting, and movement exist solely to serve the narrative and orient the audience. In UI/UX design, visual flourish and layout exist solely to **orient the user, communicate state, and reduce cognitive friction**.

* **Slop:** Adding an animated gradient border, a glowing backdrop blur, a pulsing green dot, and a monospace eyebrow because "it looks like modern software."
* **Craft:** Asking, *"Does this flourish communicate a state change or guide attention to a high-priority action?"* If the answer is no, it is unmotivated. Cut it.

If an element does not help a user understand what the tool does, where they are, or what action to take next, it is visual noise.

---

## 2. Why LLMs Emit Slop

Understanding the root cause helps you diagnose and prevent it:

1. **Distributional Convergence (The "Statistical Mean"):**
   LLMs generate the most probable next token. Unconstrained, an LLM's visual choices converge on the statistical average of every generic Tailwind/Dribbble/tutorial page scraped between 2019 and 2024: purple gradients, rounded cards, Inter font, 3-column feature grids.
2. **The RLHF "Flamboyance" Trap:**
   Models are tuned using human feedback. Evaluators rating responses quickly tend to reward output that *looks* high-effort, flashy, and complete at a glance. Flashy marketing fluff, decorative badges, and whiz-bang styling score higher with hasty reviewers than quiet, functional restraint.
3. **Context Leakage (The Agent "Thinking Out Loud" on the Canvas):**
   When an LLM is prompted with implementation details, instructions, or goals, it frequently bleeds that internal prompt context into user-facing copy and decorative headers. A developer says *"Make this run client-side in the browser"*, and the LLM plasters *"100% Client-Side WebAssembly Processing"* across the header.

---

## 3. The Taxonomy of UI Smells

### Smell 1: Monospace "Eyebrows" & Tactical Furniture
* **The Smell:** A tiny, uppercase, tracking-spaced, monospace label stamped above every single header or card:
  `01 — FUNCTION, NOT FORM // ACTIVE | 37 UNITS` or `// SYSTEM STATUS: OPTIMAL`.
* **Why it happens:** The model tries to make a generic container look "technical", "structured", or "futuristic." It's decorative cargo-culting.
* **The Fix:** Remove the eyebrow. If the header alone (`Account settings`) communicates what the section is, you don't need `// 02 — CONFIGURATION MODULE`.

### Smell 2: Context Leakage in Copy & Headers
* **The Smell:** The UI constantly explains its own backend, architecture, or prompt parameters to the end user:
  * *"Built with Hugo. Written from Neovim."*
  * *"All files processed locally in your browser for privacy."* (on an internal utility)
  * *"One campus. One app."* (leaking the executive client brief)
  * *"Real services, no mocks."* (in code or test descriptions)
  * *"Your upload is in the queue."* / *"Not processed yet."* (the server's state, not the person's)
  * `[Save 3 contacts as known people]` (a database field, `relation: known`, turned into a label)
* **Why it happens:** The model cannot separate *instructions given to it* from *what the user needs to read*.
* **The Fix:** Audit every string through the user's eyes. Does the person using this tool care about your build tool, database fields, or architectural constraints? If not, delete it.

### Smell 3: Pulsing Badges & Fake Telemetry
* **The Smell:** Pulsing neon green or blue radar dots beside labels that have no reason to pulse:
  * An `ACTIVE` badge on a profile or sprint that is simply the normal logged-in state.
  * A `VERIFIED` pill next to an internal system logo.
  * `LIVE`, `SYNCED`, `READY`, or `SYSTEM READY` badges on static pages.
* **Why it happens:** The LLM's training data is packed with SaaS landing pages showcasing simulated dashboards.
* **The Fix:** Badges are for **exceptional state changes** (e.g., `Offline`, `Error`, `Saving`). If a state is normal and perpetual, do not display a badge. Never animate a badge unless it represents an in-flight background process.

### Smell 4: The Generic Purple / Aurora Monoculture
* **The Smell:** An unprovoked `#6366f1` / `#8b5cf6` indigo/violet primary button, 135° diagonal gradients, and giant blurry gradient "aurora" blobs in the background.
* **Why it happens:** It is the single most over-represented color scheme in modern template libraries.
* **The Fix:** Ground your palette. Use high-contrast neutrals with a single, deliberate accent color driven by the active theme. Never use a gradient where a flat, confident solid color works better.

### Smell 5: "Fingernail" Cards & Card Inception
* **The Smell:** Cards featuring a curved notch or colored pill tab sticking out of the top edge ("fingernails"), or nesting cards inside cards inside cards inside a `repeat(auto-fit, minmax(280px, 1fr))` grid.
* **Why it happens:** LLMs struggle with whitespace and visual hierarchy. Rather than using typographic scale or margins to separate content, they wrap everything in a bordered container (`border border-slate-200 rounded-xl p-4 shadow-sm`).
* **The Fix:** Separate content with spacing, divider rules, or subtle typographic hierarchy. Establish priority: make the primary workspace large and asymmetric; make secondary details compact.

### Smell 6: Emoji & Icon Over-Decoration
* **The Smell:** Every header, navigation link, and bullet point has an emoji prefix:
  * `🚀 Fast Performance`
  * `✨ Smart Workflows`
  * `💡 Pro Tip`
* **Why it happens:** LLMs reach for emojis as a zero-dependency shorthand for iconography.
* **The Fix:** Ban emojis in UI controls and headings entirely. If an action or navigation item needs an icon, use a consistent, single-weight icon set (`lucide-react`) and ensure the icon adds clarity, not just color.

### Smell 7: Performative Marketing Copy ("Study-Group Slop")
* **The Smell:** Every screen reads like an insecure startup landing page:
  * Verbs: *Elevate, Supercharge, Unleash, Streamline, Empower, Unlock, Transform.*
  * Taglines: *"Experience the power of task management with our cutting-edge intuitive interface."*
  * Empty syntactical formulas: *"It's not just a dashboard — it's your command center."*
  * Login screens with slogans: *"YOUR LANGUAGE SPACE — Thoughtful practice. Your pace. Your progress."*
  * A hint beside a button that repeats the button: `[Add a reference]` *"Add a reference to something whose value you know, then type its value."*
  * A disabled button labelled with an instruction: `[Select items to import]`
* **Why it happens:** RLHF annotators reward enthusiastic, polished-sounding prose. When an LLM doesn't know what a screen does, it fills the void with vacuous corporate optimism.
* **The Fix:** Write literal, humble, human copy:
  * Bad: *"Supercharge your team's velocity with next-generation issue tracking."*
  * Good: *"Assign bugs, track progress, and ship updates."*
  * Bad: *"Welcome back, Alex! ✨ Ready to unleash today's potential?"*
  * Good: *"Overview"* or *"Today"*.
  * Bad: `[Add a reference]` with a sentence explaining it.
  * Good: `[Add a known value]` and no sentence.

### Smell 8: The Second-Order "Tasteful AI" Trap
* **The Smell:** In an attempt to avoid generic Tailwind purple, the LLM over-corrects to a predictable "indie-hacker aesthetic":
  * Background: Warm oatmeal / cream paper (`#FBF9F5`)
  * Typography: High-contrast editorial serif (Fraunces, Playfair, Cormorant) paired with JetBrains Mono
  * Accents: Terracotta, clay, or sage green
  * Decorative double slashes (`//`) on tech headings
* **Why it happens:** The counter-trend to slop has itself become a statistical average.
* **The Fix:** Match the design language to the actual medium and problem domain. Use crisp neutral surfaces, system-grade sans-serif typography, and plain sentence-case headings.

---

## 4. Practical Diri Rules (Mandatory Before Shipping)

Adapted directly from `diri-odin/AGENTS.md`:

- Say what the user needs, in plain sentence-case words. No implementation details (protocols, env var names, library names) unless the user has to type or copy them.
- Remove text that repeats a label, instructions in empty states, and padded adjectives.
- Prefer fewer controls: one entry point, secondary actions on hover or in a menu/palette, sections that appear only when they have content, no `"(0)"` counts.
- No card inside a card, decorative pills, emoji, gradients, or glows. Asked for by the owner: the violet default theme, `diri-glow` at the top of a page, and one colour per promise.
- Check rendered screenshots, not just code, before calling UI work done.

---

## 5. The Filmmaker's Rulebook: Quick Checklist

Before shipping any UI screen or component, run it through this audit:

| Check | Pass Condition | Red Flag |
| :--- | :--- | :--- |
| **Motivation** | Every animation, border, and shadow exists to communicate state or hierarchy. | "It looked too plain without it." |
| **Eyebrows** | Monospace tags and numbers are only used for genuine terminal output, shortcuts (`⌘K`), tabular numbers, or IDs. | `01 // OVERVIEW - ACTIVE` above an H2. |
| **Telemetry** | Badges and status pills only appear for dynamic, critical, or non-default states. | Pulsing green dots on static things; `SYNCED` / `READY` badges on normal cards. |
| **Leakage** | User-facing copy discusses the user's task, not the developer's tech stack or prompt history. | *"Processed client-side in browser"* or *"Built with modern React hooks"*. |
| **Copy Voice** | Direct, plain-spoken, functional sentence-case nouns and verbs. | *Elevate, Unleash, Supercharge, Seamless, Intuitive, Empower*. |
| **Containers** | Whitespace, type contrast, and single hairlines structure the layout. | 12 identical rounded bordered cards on a rigid grid, or cards nested inside cards. |
| **Iconography** | Clean, monochrome or single-palette `lucide-react` icons with dedicated functional meaning. | Emojis (`✨`, `🚀`, `🔥`) decorating headers and buttons. |
| **Visual Check** | Rendered screenshots inspected across Light and Dark modes, desktop and mobile. | "Typecheck passed so the UI must look fine." |

---

## 6. Identity Shift Specific Banned Patterns (Must Purge & Never Re-introduce)

Every legacy pattern below exists in the Identity Shift codebase and MUST be replaced with its Diri equivalent — never copied into new or edited components.

| Banned Pattern in Identity Shift | Replacement |
| :--- | :--- |
| `.bg-blooms`, `.bloom-violet`, `.bloom-emerald`, blurry radial background orbs (`blur-[100px]`, `blur-[120px]`, `blur-[140px]`) | Solid `var(--surface-0)` window canvas + optional static subtle film grain (`var(--grain-opacity)`). |
| `.glass-pane`, `.glass-panel`, `.glass-audit-card`, `backdrop-blur-2xl` / `backdrop-blur-3xl` on cards, sidebars, or dialogs | Crisp elevation ladder (`--surface-1`..`--surface-5`) with 1px tonal `--border` hairlines and calibrated 3-tier shadows. Translucent header blur ONLY when a sticky header scrolls over content, with `@media (prefers-reduced-transparency: reduce)` fallback. One exception, asked for by the owner: the floating phone tabs use `diri-glass`. |
| Double-slash headings: `Identity // Shift`, `Sprint // Control`, `Weekly // Review`, `Monthly // Mirror`, `Account // Settings` | Plain sentence-case headings: `Overview`, `Sprints`, `Weekly review`, `Monthly review`, `Account settings`. |
| Sci-fi / tactical copy: `"Navigation Matrix"`, `"Access Module"`, `"Account Core"`, `"System Controls"`, `"Memory Bank Offline"`, `"Neural trajectories stabilized."`, `"System Idle / Status: Standby"`, `"Technical Audit of the Self // Data Integrity Required"`, `"Resuming 2026 Progress Audit"`, `"Establish Identity"`, `"New Access Key"` | Plain human nouns & verbs: `Navigation`, `Account`, `Shortcuts`, `Start a sprint to see monthly reviews.`, `Today logged.`, `No active sprint`, `Sign in`, `Create account`, `Reset password`. |
| Static `animate-pulse` status dots, `SYNCED` / `READY` / `ACTIVE` telemetry pills, neon `.emerald-glow` / `.violet-glow`, `.shimmer`, `focus-violet` as the default primary accent | High-contrast neutral `--primary-bg` / `--primary-fg` (or active theme accent when a preset/custom theme is selected). Semantic status colors (`--status-active`, `--status-waiting`, `--status-danger`) ONLY for real state changes. Zero idle pulsing animations. |
| Hardcoded dark-only colors: `#14141F`, `#0C0C12`, `text-white/*`, `bg-white/*`, `border-white/*`, `hover:bg-white/*`, `border-black/*` | Semantic CSS variables: `var(--surface-*)`, `var(--ink)`, `var(--ink-secondary)`, `var(--ink-muted)`, `var(--border)`, `var(--border-strong)`, `var(--fill-hover)`, `var(--fill-active)`, `var(--fill-pressed)`, `var(--primary-bg)`, `var(--primary-fg)`, `var(--status-*)` so Light, Dark, all 6 built-in themes, and Custom OKLCH themes all render identically sharply. |
| Bouncy / bloated button hovers: `hover:scale-105`, `hover:scale-110`, `scale-125` on icons | Tactile press only: `active:scale-[0.97]` with `140ms cubic-bezier(0.16, 1, 0.3, 1)`. Zero idle or hover scale bloat. |
| All-caps tracking-widest buttons & eyebrows (`font-mono text-[10px] uppercase tracking-[0.2em]`) | Sentence-case `font-medium` labels using the 6-role typography scale. Monospace ONLY for `tabular-nums` data, keyboard shortcuts (`⌘K`, `esc`), and technical IDs. |

---

## 7. Summary Rule

> **If a design choice only exists to announce that the creator knew how to make it, delete it.**
>
> Build tools that get out of the way. Make every pixel motivated.
