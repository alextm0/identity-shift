# Identity Shifter

A two-minutes-a-day accountability app, used on a phone first. Next.js 16, React 19, Tailwind v4, Drizzle on Neon.

## Interface work

Read both skills before you change anything a person sees:

- `.claude/skills/diri-design-system/SKILL.md`: colours, surfaces, type, density, motion and interaction rules.
- `.claude/skills/anti-slop/SKILL.md`: what not to ship, and the checklist every screen must pass.

Where this repo differs from those files:

- Contrast floors win over the listed hex values. Some muted, status and link colours are a little lighter or darker than the table.
- Focus rings use `--focus-ring-solid`, because the translucent ring is too faint on some surfaces.
- Type follows the iPhone (asked for by Alex): San Francisco on Apple devices, Inter elsewhere. On phones, page titles are 34px bold, section titles 20px semibold, body 17px, footnotes 13px, micro 12px, and segmented controls use 13px. Every control is at least 44px high. From 768px the sizes are smaller. Use the `diri-*` type classes; `--track` in `globals.css` gives Inter the letter spacing that Apple devices apply by themselves.
- Alex chose the widget look (January 2027) and wants the one before it kept: Settings has Look: Widgets (default), Dusk sky (the same over `public/images/dusk.svg`) and Classic. In code `useWidgets()` is true for the first two, and their styles are at the end of `globals.css`. Widgets sits on the theme's own background (Alex found the black one too serious); only Dusk sky brings a palette. Change what a page shows for both, or behind `useWidgets`. In widgets every drawing carries its number or date.
- Colour as text: use `--status-active-ink`, `--status-waiting-ink` and `--status-danger-ink`. The plain status colours are for dots, bars and fills.
- Alex asked for an iOS look on the phone: the floating tabs are glass (`diri-glass`). Nothing else is. Cards, sheets and dialogs stay solid.
- Alex found the neutral look dull and asked for colour. The default theme is Dusk (violet), pages start with `diri-glow`, and every promise has its own colour: put `data-hue` on the element and use `hue`, `hue-fill` (behind white text) and `hue-tint`. Only promises get these colours, and a card fills with its colour only when the promise is kept.
- Pages say "experiment", never "sprint". "Sprint" is only the name in code and in the database.

How it fits together:

- `src/lib/promise-look.ts` picks a colour and an icon until the person chooses. `src/lib/user-settings.ts` lists the settings, kept in `users.settings`.
- "Today" is `getUserNow(userId)` on the server and `usePersonNow()` in the browser, never `new Date()`: the person has a time zone and chooses the hour at which their day starts.
- `today-board.tsx` works out everything a tap changes by itself, because Next.js 16.1 sometimes never shows the page that comes back with an action.
- One tap on Today (`markPromiseAction`) creates the day in `dailyLog` when there is none, so every screen counts it. Taking back the last mark removes an unwritten day again.
- A past day without a `dailyLog` is "unknown" in code. What was owed on it counts as missed, pages say so, and it can be logged later. It never says that something to avoid happened. `use-cases/days.ts` builds every day from all sources.
- Days off live in `users.settings.daysOff`. Data access puts them on every experiment, and `SprintWindow.daysOff` is what every rule about owing reads. Only days from today on can be chosen.
- A promise can be there for a part of its experiment: from `startsOn` (added later) until the day before `archivedOn`. `isThere` in `use-cases/commitments.ts` knows, and every rule about owing asks it. Archived promises take no place and are never deleted by an edit. `skippedOn` is the day its experiment was ended before it was marked: nothing is owed for it that day, and pages show it as skipped.
- Two promises are one only when the person chose it: `promise.seriesId` holds the id of the first one, for one that goes on in a new experiment or is added again. The same words link nothing, and another type or kind starts a new one. `samePromises` in `use-cases/streaks.ts` puts the parts together, newest last, and every count goes through it: a day that two parts share is owed once, and the newest part's weekly number counts. Use `keptOf`, never `keptDays`, for what was kept.
- `sprint.endDate` is the planned end. `endedOn` is the person's day on which it was ended, and data access puts it into `endDate` (`plannedEndDate` keeps the plan).
- Imports (`use-cases/import/`) are read in the browser and sent in parts. What another app assumed (Grit's "missed" on unopened days) is left out.
- A page that has to lead on uses `<GoTo>`, not `redirect()`: after the loading screen has been sent, `redirect()` ends in React error 310.
- `src/lib/theme/` derives every colour. `ThemeProvider` writes them to `<html>` as CSS variables. The inline script in `src/app/layout.tsx` does the same before first paint and needs the nonce from `src/proxy.ts`.
- `src/app/globals.css` holds the Dusk theme as the fallback, plus the type, surface and density classes. Components use its Tailwind names (`bg-surface-2`, `text-ink-muted`, `border-border`), never hex values.
- The phone tabs are icons only (each keeps its name for screen readers). A lens of glass (`diri-lens`, `use-tab-lens.ts`) lies over the current one, stays under a finger along the bar and opens the tab it is let go on. Nothing scrolls from the bar (`touch-none`), or iPhones take a slanted slide for scrolling. They step back while the page scrolls down (`use-tabs-recede.ts`) and never disappear. A page with its own bar at the bottom sets `data-own-bar`.
- Alex wants few words: no filler, no reminder cards, no text where an icon or a drawing says it. Icon buttons have an `aria-label`. How something looks is changed in Settings or on the promise itself.
- Never pull a button to the edge with a negative margin. The way back is `BackLink`.
- `WizardFrame` holds the yearly plan and review: every step can be opened, nothing is required but one goal, and typed text is saved on each move. `EntryList` is every list a person types: Enter adds, Shift+Enter starts a line. `src/lib/life-areas.ts` has the icon of each life area.
- No insights, advice, ready-made sentences or requests for feedback for now: Alex wants the app solid and clear first. Say it with a drawing and keep words for what the person wrote. The weekly questions and the month rating are gone, but their saved answers stay in the database and in the export.
- Alex does not want words that repeat a drawing ("2 to keep today" beside the ring). Today's title is the weekday with the date and the run, and the ring beside it. It says words only for a day off, everything kept, or clean so far.
- One main thing per page, then details. Week, Month and Statistics start with `KeptHero` (the ring, what was kept, a few facts). `buildWeek` and `buildMonth` in `use-cases/period.ts` count for them.
- `components/days/` holds what every page about days shares: a day is a `DayRing` (full when all was kept), a promise is a `PromiseChip`, energy is an `EnergyBattery`, and a tap on a day opens `DaySheet`. Use them instead of a new drawing for the same thing.
- Finish the day and the form of one day share `KeepRow` (a promise as a row that fills with its colour, swiped or tapped), `EnergyPicker`, `WordRow` (each field is its own card) and `BlockerPicker`. Both have their own bar at the bottom.
- One letter goes to a page (`GO_KEYS` in `use-go-shortcuts.ts`): T Today, E Experiment, Y Year, D Days, W Week, M Month, S Statistics, F Finish. Not from a field, a sheet or a page with something unsaved.
- Each promise has its own card view (`look.view`), and each action its own sound (`toneFor` in `src/lib/sound/`).
- The Experiment page shows each promise of the running experiment as a quest under its yearly goal: a ring, how often it was kept of all that is promised (`questPlan`) and every day of the experiment as a small grid (`PromiseSpan`). A press opens the promise sheet with the way to the end, without comments. Alex likes Grit's challenges: take ideas, never its design.
- Days are listed one by one, also those without a log. Days with nothing kept are marked on the charts in Statistics, not in a section of their own.
- A new default for a setting reaches people who have saved settings only under a new key (see `goalOnCard`).
- A constant that a server page needs must not be exported from a "use client" file: it arrives there as a reference (see `day-marks.ts`).
- `src/lib/motion/springs.ts` has every duration. `src/components/motion/` has the gliding hover pill, the list keyboard logic and the overlay stack.

The look is inspired by [Diri](https://github.com/cristicretu/diri), which is AGPL-3.0. Never copy or translate its source into this repo. Work from the design rules above.

## Checks

`npm run verify` runs `typecheck`, `typecheck:all`, `lint`, `check:invariants`, `check:invariants:test`, `test -- --run`, `build`, and `check:bundle`. `npm run test:smoke` runs the unauthenticated Playwright smoke suite. If types fail inside `.next/types`, delete that folder and run `npx next typegen`.

## Workflow & repo hygiene

- Operational skills live under `.claude/skills/`: `changelog/SKILL.md`, `release/SKILL.md`, and `triage-feedback/SKILL.md`.
- Attach PR screenshots and recordings with `gh pr create --attach` / `gh pr edit --attach` (or a shared `pr-images` branch). Do not add new files under `.github/pr-images/` on `main`.
- Add production dependencies only when they materially reduce risk; explain the tradeoff in the PR.

Merging to `main` deploys to production.
