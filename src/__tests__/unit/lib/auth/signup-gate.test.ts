import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = {
    ADMIN_EMAILS: undefined as string | undefined,
    SIGNUP_INVITE_CODE: undefined as string | undefined,
    ALLOWED_SIGNUP_EMAILS: undefined as string | undefined,
};

vi.mock('@/env', () => ({ env: mockEnv }));

describe('signup-gate', () => {
    beforeEach(() => {
        mockEnv.ADMIN_EMAILS = undefined;
        mockEnv.SIGNUP_INVITE_CODE = undefined;
        mockEnv.ALLOWED_SIGNUP_EMAILS = undefined;
    });

    it('checks admin emails case-insensitively', async () => {
        const { isAdminEmail } = await import('@/lib/auth/signup-gate');
        expect(isAdminEmail('owner@example.com')).toBe(false);

        mockEnv.ADMIN_EMAILS = ' Owner@Example.com , other@example.com ';
        expect(isAdminEmail('owner@example.com')).toBe(true);
        expect(isAdminEmail('OTHER@example.com')).toBe(true);
        expect(isAdminEmail('user@example.com')).toBe(false);
    });

    it('allows sign-up when neither invite code nor allowlist is set', async () => {
        const { isSignupRestricted, validateSignupAccess } = await import('@/lib/auth/signup-gate');
        expect(isSignupRestricted()).toBe(false);
        expect(validateSignupAccess({ email: 'anyone@example.com' })).toEqual({ allowed: true });
    });

    it('gates sign-up with invite code using constant-time comparison', async () => {
        const { isInviteCodeRequired, validateSignupAccess } = await import('@/lib/auth/signup-gate');
        mockEnv.SIGNUP_INVITE_CODE = 'beta-2027';
        expect(isInviteCodeRequired()).toBe(true);
        expect(validateSignupAccess({ email: 'a@example.com', inviteCode: 'wrong' }).allowed).toBe(false);
        expect(validateSignupAccess({ email: 'a@example.com' }).allowed).toBe(false);
        expect(validateSignupAccess({ email: 'a@example.com', inviteCode: 'beta-2027' }).allowed).toBe(true);
    });

    it('allows sign-up when email is on allowlist even without invite code', async () => {
        const { validateSignupAccess } = await import('@/lib/auth/signup-gate');
        mockEnv.SIGNUP_INVITE_CODE = 'beta-2027';
        mockEnv.ALLOWED_SIGNUP_EMAILS = 'vip@example.com';

        expect(validateSignupAccess({ email: 'VIP@example.com' }).allowed).toBe(true);
        expect(validateSignupAccess({ email: 'stranger@example.com', inviteCode: 'beta-2027' }).allowed).toBe(true);
        expect(validateSignupAccess({ email: 'stranger@example.com', inviteCode: 'nope' }).allowed).toBe(false);
    });
});

