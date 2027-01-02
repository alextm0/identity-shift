---
name: release
description: Cut, verify, tag, and publish a production release of Identity Shifter (Next.js 16, Vercel, Neon). Includes database migration checks, release notes, live route verification, red-main diagnosis, and rollback steps.
---

# Release

Merging to `main` deploys to production on Vercel automatically. A release marks a known-good commit on `main` with a `vX.Y.Z` tag, verified checks, and user-facing release notes.

## 1. Check state and pick the version

Fetch `origin/main` and tags, inspect what changed since the last `v*` tag, and verify CI is green on `main`.

```bash
git fetch origin main --tags
PREV=$(git tag -l 'v*' --sort=-v:refname | head -n 1)
echo "Previous tag: $PREV"
git log --first-parent --oneline "$PREV..origin/main"
gh run list --branch main --limit 1
```

In Windows PowerShell:

```powershell
git fetch origin main --tags
$prev = git tag -l 'v*' --sort=-v:refname | Select-Object -First 1
Write-Output "Previous tag: $prev"
git log --first-parent --oneline "$prev..origin/main"
gh run list --branch main --limit 1
```

Do not tag if the latest `main` CI run is red or still running. See section 6 if `main` is red.

Pick the semver bump:

- **Patch (`v0.2.x`):** Bug fixes, copy fixes, or small polish with no new main flows.
- **Minor (`v0.x.0`):** New user-facing features or meaningful workflow changes.
- **Major (`vX.0.0`):** Breaking changes to accounts, exports, or stored data semantics.

## 2. Check Drizzle migrations for Neon

List any migration files added or edited in `drizzle/` since the previous tag:

```bash
git diff "$PREV..origin/main" --name-only -- drizzle/
```

If any SQL file appears under `drizzle/`:

1. Confirm every change is additive and safe while the previous app version is still running (new nullable columns, new tables, new indexes). Do not drop or rename columns in the same release that removes their code references.
2. Verify the migration is already applied to the production Neon database before releasing or deploying code that reads or writes the new schema.
3. Keep the `drizzle/meta/` journal in sync with the SQL files.
4. Confirm a Neon restore point or branch exists if the migration alters existing rows.

## 3. Run local checks

Run verification on the exact commit you plan to tag:

```bash
npm run verify
npm run test:smoke
```

If `verify` or `test:smoke` is not yet wired in `package.json` on the current branch, run the individual checks instead:

```bash
npm run typecheck
npm run lint
npm run test:run
npm run build
npx playwright test e2e/smoke.spec.ts
```

For smoke tests against a local `next start` server without a live database, pass dummy `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEXT_PUBLIC_NEON_AUTH_BASE_URL`, and `NEXT_PUBLIC_NEON_AUTH_URL` values matching `.github/workflows/ci.yml`.

## 4. Draft release notes

Follow `.claude/skills/changelog/SKILL.md` to write `notes.md` (outside the tracked tree, or remove it after publishing). Run its full pre-publish checklist before tagging:

- 250 words or fewer (excluding alt text)
- Screen words only ("experiment", never "sprint") and no internal names
- Every image URL returns HTTP 200 and is pinned to a commit SHA
- Rendered cleanly with `gh api markdown -f text=@notes.md -f mode=gfm`

## 5. Tag, publish, and verify production

1. Confirm the commit SHA at `origin/main`:
   ```bash
   SHA=$(git rev-parse origin/main)
   echo "Releasing $SHA"
   ```
2. Create and publish the GitHub Release (creates the annotated/lightweight tag at `$SHA`):
   ```bash
   gh release create vX.Y.Z --target "$SHA" --title "vX.Y.Z: <short plain title>" --notes-file notes.md
   ```
   Wait for the user's explicit confirmation before running `gh release create` if you are acting as an agent.
3. Confirm the Vercel production deployment for `$SHA` finished successfully (status `Ready` in the Vercel dashboard or `gh api repos/:owner/:repo/deployments`).
4. Verify live production routes return the expected status codes and headers:
   - `/` returns HTTP 200 with `content-security-policy` containing `nonce-` and security headers
   - `/auth/sign-in` returns HTTP 200
   - `/privacy` returns HTTP 200
   - `/dashboard` redirects unauthenticated requests to `/auth/sign-in`
   - `/api/health` returns HTTP 200 (if that route exists in this release)
5. Delete the temporary `notes.md` if it sits inside the working tree.

## 6. Red `main` and rollback

### Diagnosing a red `main`

Check the failing job logs with `gh run view <run-id> --log-failed`. Classify the failure before acting:

- **Broken app** (typecheck error, build error, invariant failure, deterministic unit failure, or failing smoke route): stop releasing. Either revert the offending PR on `main` or ship a minimal forward fix PR.
- **Stale or flaky test** (timing race, selector mismatch after an intentional UI copy change, external network hiccup): confirm the app route works directly, re-run only the failed job once if transient, and fix the brittle test on a follow-up PR. Do not leave `main` red or disable checks to force a tag.

### Rollback

1. **App rollback:** Use Vercel instant rollback to promote the previous `Ready` production deployment immediately.
2. **Database rule:** Never run destructive down-migrations against production Neon during an incident. Because migrations must be additive (nullable columns, new tables, backward-compatible defaults), rolling back the Vercel deployment leaves the previous app running cleanly against the current schema.
3. **Follow-up:** Open an issue or PR with the failing commit SHA, error symptom, and verification steps. Tag a new patch release once the fix is merged and green on `main`.
