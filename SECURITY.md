# Security

## Reporting a vulnerability

Report security vulnerabilities privately at https://github.com/alextm0/identity-shift/security/advisories/new.

Do not open a public issue, pull request, or discussion for a security bug.

Include what is affected, steps to reproduce, and any impact you observed. Remove personal journal notes, promises, emails, and session cookies from any screenshots or logs you attach.

## Security posture

The repository currently enforces the following controls:

- **Tenant scoping:** Data access helpers in `src/lib/data-access/base.ts` scope queries by the authenticated user ID (`createOwnershipCondition` and `createOwnershipAndIdCondition`).
- **Drizzle query guards:** ESLint enables `drizzle/enforce-delete-with-where` and `drizzle/enforce-update-with-where` as errors across application code in `eslint.config.mjs` (ESLint also runs on test files and `e2e/` with those Drizzle rules disabled only for tests; `scripts/**` is ignored).
- **Content Security Policy:** `src/proxy.ts` generates a per-request nonce for scripts (`script-src 'self' 'nonce-...' 'strict-dynamic'`), sets `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, and `upgrade-insecure-requests`, and redirects unauthenticated requests for non-public paths to `/auth/sign-in` based on session cookie presence.
- **Security headers:** `next.config.ts` sets `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, and `X-DNS-Prefetch-Control: on`.
- **Logging:** Database retry handling in `src/lib/data-access/base.ts` avoids quoting outer failed query strings so user-written content is not written to logs. Do not log private notes, promises, emails, cookies, or secrets.

Note: `style-src 'self' 'unsafe-inline'` is currently allowed in `src/proxy.ts`, and `src/proxy.ts` only checks session cookie existence before server routes verify access.

## Scope and response

This project is maintained by a single owner on a best-effort basis, with no formal SLA or bug bounty program.

In scope:

- Authentication, session handling, or authorization bypasses
- Cross-user data access or leakage
- Injection, XSS, or CSP bypasses
- Exposure of user notes, promises, emails, cookies, or secrets

Reports are reviewed as time permits. You will receive an acknowledgment when the report is read and updates as a fix is prepared or if the issue is out of scope.
