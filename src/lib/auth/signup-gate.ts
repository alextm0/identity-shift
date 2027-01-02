import { timingSafeEqual } from 'node:crypto';
import { env } from '@/env';

function parseEmailList(raw: string | undefined): Set<string> {
    if (!raw) return new Set();
    return new Set(
        raw
            .split(',')
            .map((entry) => entry.trim().toLowerCase())
            .filter(Boolean)
    );
}

function safeEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
}

export function isAdminEmail(email: string | null | undefined): boolean {
    if (!email) return false;
    const admins = parseEmailList(env.ADMIN_EMAILS);
    if (admins.size === 0) return false;
    return admins.has(email.trim().toLowerCase());
}

export function isInviteCodeRequired(): boolean {
    return Boolean(env.SIGNUP_INVITE_CODE);
}

export function isSignupRestricted(): boolean {
    return Boolean(env.SIGNUP_INVITE_CODE || parseEmailList(env.ALLOWED_SIGNUP_EMAILS).size > 0);
}

export function validateSignupAccess({
    email,
    inviteCode,
}: {
    email?: string | null;
    inviteCode?: string | null;
}): { allowed: boolean; reason?: string } {
    const expectedCode = env.SIGNUP_INVITE_CODE;
    const allowlist = parseEmailList(env.ALLOWED_SIGNUP_EMAILS);
    const hasCode = Boolean(expectedCode);
    const hasAllowlist = allowlist.size > 0;

    if (!hasCode && !hasAllowlist) {
        return { allowed: true };
    }

    const normalizedEmail = email?.trim().toLowerCase() ?? '';
    const trimmedCode = inviteCode?.trim() ?? '';

    const emailAllowed = hasAllowlist && normalizedEmail.length > 0 && allowlist.has(normalizedEmail);
    const codeAllowed = hasCode && trimmedCode.length > 0 && safeEqual(trimmedCode, expectedCode!);

    if (emailAllowed || codeAllowed) {
        return { allowed: true };
    }

    if (hasCode) {
        return {
            allowed: false,
            reason: 'A valid invite code is required to create an account.',
        };
    }

    return {
        allowed: false,
        reason: 'This email is not on the invite list.',
    };
}

