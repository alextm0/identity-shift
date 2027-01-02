---
name: changelog
description: Write plain, user-facing release notes for Identity Shifter from merged pull requests between the previous release tag and origin/main. Use before tagging or publishing a GitHub Release.
---

# Changelog

Write short release notes for people who use Identity Shifter, not for developers. Follow `.claude/skills/anti-slop/SKILL.md` for every line.

## 1. Gather merged changes

Find the previous release tag and list first-parent commits up to `origin/main`.

```bash
git fetch origin main --tags
PREV=$(git tag -l 'v*' --sort=-v:refname | head -n 1)
git log --first-parent --oneline "$PREV..origin/main"
```

In Windows PowerShell:

```powershell
git fetch origin main --tags
$prev = git tag -l 'v*' --sort=-v:refname | Select-Object -First 1
git log --first-parent --oneline "$prev..origin/main"
```

Read the PR title and body for each merge commit you plan to include:

```bash
gh pr view <number> --json number,title,body,labels,mergedAt
```

## 2. Filter out user-invisible work

Drop anything a person using the app cannot see or feel:

- CI workflows, build scripts, lint rules, and invariant checks
- Unit tests, end-to-end tests, and test fixtures
- Code refactors with no behavior change
- ImgBot, Dependabot, and routine dependency bumps (keep only if a bump fixes a visible bug or security issue, and describe the effect)
- Agent skills, internal docs, and README edits

Group small PRs that changed the same screen or flow into one bullet.

## 3. Structure

Keep the whole note under **250 words** (alt text excluded).

### Lead items (1–2)

Each lead gets a short heading describing what the person can now do or see: sentence case, under 8 words, no trailing period. Follow it with 2–4 plain sentences and 1 picture with plain alt text.

```markdown
### Log a missed day from Days

You can now tap any unlogged past day in Days and record what happened. Counts on Week, Month, and Statistics update right away. On desktop, press `D` to jump to Days; on phone, tap the Days tab.

<img src="https://raw.githubusercontent.com/alextm0/identity-shift/<commit>/.github/pr-images/<path>.png" width="320" alt="Days list showing an unlogged day open for editing">
```

Pin image URLs to a commit SHA on `main`, never to a mutable branch name. Use made-up data in every screenshot.

### Other changes (max 6 bullets)

One sentence per bullet. Start with what changed or where to find it. Note phone vs. desktop differences plainly when behavior differs.

```markdown
### Other changes

- You can start your day at a custom hour in Settings (`Today` resets at that hour instead of midnight).
- On desktop, single-letter shortcuts jump between Today, Days, Year, and Settings. Phone keeps the bottom tab bar.
```

### Fixes (max 6 bullets)

Symptom-first, one sentence per bullet, no `Fixed:` prefix. State what went wrong from the user's point of view, plus the PR number if helpful.

```markdown
### Fixes

- Ending an experiment mid-week could leave that day's timer or counted minutes unsaved (#69).
- A promise continued into a new experiment could count twice on the day of the change (#70).
```

Skip `### Other changes` or `### Fixes` if a section has no qualifying items.

## 4. Voice and word rules

- Follow `.claude/skills/anti-slop/SKILL.md`. Plain, literal, sentence-case prose.
- Use screen words only: **experiment** (never "sprint"), **Today**, **Days**, **Week**, **Month**, **Statistics**, **Year**, **Settings**, **Finish**.
- Do not name internal tools, frameworks, tables, or types: no Drizzle, Neon, Next.js, RSC, Vercel, Postgres, `dailyLog`, `SprintWindow`, or `seriesId`.
- Do not use hype verbs (*elevate, unlock, streamline, empower, transform, seamless*) or exclamation marks.
- Do not repeat headings or add decorative emojis or badges.
- If behavior differs between phone and desktop, say so in one plain clause.
- If a change affects existing data, settings, or imports, state it clearly.

## 5. Pre-publish checklist

Run every check before passing the notes file to `gh release create`:

1. **Length:** Count words excluding image alt text and HTML tags. Confirm the total is 250 words or fewer.
2. **Terms:** Search the draft for banned words (`sprint`, `Drizzle`, `Neon`, `Next.js`, `RSC`, `dailyLog`, `SprintWindow`, `!`). Remove any hits.
3. **Image URLs:** Confirm every `<img src="...">` returns HTTP 200 and uses a pinned commit SHA (not `main`).
   ```bash
   curl -sI -o /dev/null -w "%{http_code}\n" "<image-url>"
   ```
   ```powershell
   (Invoke-WebRequest -Uri "<image-url>" -Method Head -UseBasicParsing).StatusCode
   ```
4. **Rendered preview:** Check GitHub Flavored Markdown rendering via the API:
   ```bash
   gh api markdown -f text=@notes.md -f mode=gfm > /tmp/notes.html
   ```
   Confirm headings, bullets, links, and images render cleanly with no stray raw markup.
5. **Privacy:** Confirm screenshots and examples contain no real names, emails, personal promises, or journal notes.
