---
name: triage-feedback
description: Investigate and reproduce a user-reported bug or feedback item in Identity Shifter while protecting personal data. Traces from report to code path, checks breadth, reproduces in Vitest or Playwright, and reports evidence, hypothesis, and fix.
---

# Triage feedback

Turn a user report into a verified root cause and minimal fix without exposing private user data.

## 1. Locate the report

Check the available sources (not all exist on every branch):

- GitHub Issues (`gh issue list` / `gh issue view <number>`)
- Support ID supplied by the reporter (use this ID instead of any name or email)
- `/account/feedback` or `npm run feedback` if present on this branch

Record the symptom in one plain sentence before reading code.

## 2. Narrow the context

Collect only the technical context needed to reproduce:

- **Device and viewport:** phone (iOS Safari / installed web app / Android Chrome) vs. desktop browser and approximate width
- **Time zone and day-start hour:** relevant for any "today", rollover, missed-day, or week/month boundary bug (check `getUserNow` and `usePersonNow`)
- **Theme, mode, and look:** Light, Dark, Auto, preset or custom theme, and Look setting (`Widgets`, `Dusk sky`, `Classic`)
- **Error digest or status:** Next.js error digest, HTTP status code, or visible message (never raw payloads containing user notes)
- **Timing:** approximate time and recent deployment/release tag (`git tag -l 'v*' --sort=-v:refname`)

## 3. Trace the code

Follow the user flow from screen to database:

1. **Route and UI:** `src/app/` and `src/components/` — check client state, optimistic updates (such as `today-board.tsx`), keyboard shortcuts, and mobile bottom-bar overlap (`data-own-bar`).
2. **Server Actions:** `src/actions/` — check input validation, auth/ownership checks, error handling, and whether errors could leak notes into logs.
3. **Use cases:** `src/use-cases/` — check date, counting, and experiment rules:
   - `days.ts`: unlogged past days count owed promises as missed (`unknown` in code).
   - `commitments.ts`: `isThere` enforces `startsOn` and `archivedOn`.
   - `streaks.ts`: `samePromises` merges linked promises via `seriesId`; use `keptOf`, not `keptDays`.
   - `period.ts`: `buildWeek` and `buildMonth` drive Week, Month, and Statistics.
   - `SprintWindow.daysOff`: days off apply only from today forward.
   - `endedOn` vs. `plannedEndDate` and `skippedOn`: check mid-week endings and early skips.
4. **Proxy and layout:** `src/proxy.ts` (CSP nonce, public path list, cookie redirect) and `src/app/layout.tsx` (theme bootstrap script).

## 4. Check breadth

Before fixing a single spot, check whether the same assumption appears elsewhere:

- Other screens showing the same count or day (`Today`, `Days`, `Week`, `Month`, `Statistics`, `Year`, `Export`)
- Both phone and desktop layouts
- Both Light and Dark modes, and `Widgets` vs. `Classic` look
- Edge cases around mid-week experiment changes, archived promises, continued promises (`seriesId`), and non-midnight day-start hours

## 5. Reproduce before fixing

- Write a minimal failing test in **Vitest** for pure rules, date math, counting, imports, or server action validation.
- Write a minimal failing test in **Playwright** for layout, navigation, focus, redirects, CSP, or multi-step UI behavior.
- Use synthetic, made-up data in every fixture and test.

If you cannot reproduce the bug, state what you tested and what missing fact would distinguish the remaining hypotheses.

## 6. Report format

Keep the handoff note concise and strictly factual:

- **Evidence:** Exact repro command or test, observed output, affected files and line numbers, and recent commit or release if relevant.
- **Hypothesis:** Single clear explanation of why the symptom happens (or ranked candidates if unconfirmed).
- **Fix:** Minimal code change, regression test added, and verification results. Note any broader screens checked or left for a follow-up PR.

## Privacy rules (mandatory)

Never paste or commit any of the following into public issues, PRs, commits, logs, screenshots, or test fixtures:

- Personal journal notes, daily reflections, wins, or plan/review answers
- Real promise names written by a user
- Email addresses, full names, or account identifiers
- Unredacted screenshots showing real user data
- Session cookies (`__Secure-neon-auth.session_token`, `neon-auth.session_token`), auth tokens, or environment secrets

In all public text (issues, PRs, release notes, commit messages), refer to reporters by **Support ID** only. If a screenshot is needed for a bug report, recreate the state with made-up data or crop/redact everything personal before sharing.
