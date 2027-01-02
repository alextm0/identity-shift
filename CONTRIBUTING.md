# Contributing

Identity Shifter is a two-minutes-a-day accountability app built phone first. The interface uses plain, short copy and refers to a period as an "experiment" rather than a "sprint". ("Sprint" stays only in code and database names.)

## Setup

1. Install Node.js 22 or newer.
2. Run `npm ci`.
3. Create `.env.local` with your Neon Postgres and Neon Auth values:
   - `DATABASE_URL`
   - `NEON_AUTH_BASE_URL`
   - `NEXT_PUBLIC_NEON_AUTH_BASE_URL`
   - `NEXT_PUBLIC_NEON_AUTH_URL`
4. Start the development server with `npm run dev`.

## Verification

Before opening a pull request, run:

- `npm run verify`
- `npm run test:smoke`
- `npm run typecheck:all`

For UI changes, also inspect the rendered screens on both phone and desktop widths in light and dark modes.

## Pull requests

- Keep one purpose per pull request.
- Write a plain-English title that describes the change.
- Attach screenshots or recordings with `gh pr create --attach`, `gh pr edit --attach`, or the GitHub UI. Do not commit new files under `.github/pr-images/` on `main`.
- Keep Drizzle migrations additive and reversible so existing stored data remains compatible.
- Explain why any new production dependency is needed in the pull request description.

## References

- [CLAUDE.md](CLAUDE.md) — architecture notes and product conventions
- [.claude/skills/diri-design-system/SKILL.md](.claude/skills/diri-design-system/SKILL.md) — colors, surfaces, type, density, and motion
- [.claude/skills/anti-slop/SKILL.md](.claude/skills/anti-slop/SKILL.md) — UI and copy checklist
- [SECURITY.md](SECURITY.md) — reporting security issues and security boundaries
