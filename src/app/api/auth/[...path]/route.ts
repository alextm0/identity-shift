import { authApiHandler } from '@neondatabase/neon-js/auth/next';
import { NextRequest, NextResponse } from 'next/server';
import { isSignupRestricted, validateSignupAccess } from '@/lib/auth/signup-gate';
import { checkRateLimit } from '@/lib/rate-limit';

const handler = authApiHandler();

export const GET = handler.GET;

function clientIp(request: NextRequest): string {
    const forwarded = request.headers.get('x-forwarded-for');
    if (forwarded) {
        const first = forwarded.split(',')[0]?.trim();
        if (first) return first;
    }
    return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

const EMAIL_RATE_LIMITED_SUFFIXES = [
    '/sign-in/email',
    '/sign-up/email',
    '/forget-password',
    '/request-password-reset',
    '/reset-password',
    '/send-verification-email',
];

function isEmailRateLimitedPath(pathname: string): boolean {
    return EMAIL_RATE_LIMITED_SUFFIXES.some((suffix) => pathname.endsWith(suffix));
}

async function readEmailFromBody(request: NextRequest): Promise<string | undefined> {
    try {
        const body = (await request.clone().json()) as { email?: unknown };
        if (typeof body?.email === 'string') {
            return body.email;
        }
    } catch {
        // Invalid or non-JSON body: let validation or auth handler reject it
    }
    return undefined;
}

export async function POST(
    request: NextRequest,
    context: { params: Promise<{ path: string[] }> }
) {
    const pathname = request.nextUrl.pathname;
    const ip = clientIp(request);
    const limit = await checkRateLimit(`auth-post:${ip}`, 150, 5 * 60_000);
    if (!limit.allowed) {
        return NextResponse.json(
            {
                code: 'RATE_LIMIT',
                message: 'Too many attempts. Please wait a few minutes.',
            },
            { status: 429 }
        );
    }

    const isSignUpEmail = pathname.endsWith('/sign-up/email');
    const isSocialSignIn = pathname.endsWith('/sign-in/social');
    const checkEmailLimit = isEmailRateLimitedPath(pathname);
    const signupRestricted = isSignupRestricted();

    if (signupRestricted && isSocialSignIn) {
        return NextResponse.json(
            {
                code: 'SIGNUP_RESTRICTED',
                message: 'Social sign-in is disabled while sign-up is restricted.',
            },
            { status: 403 }
        );
    }

    let email: string | undefined;
    if (checkEmailLimit || (signupRestricted && isSignUpEmail)) {
        email = await readEmailFromBody(request);
    }

    if (checkEmailLimit && email) {
        const normalizedEmail = email.trim().toLowerCase();
        if (normalizedEmail) {
            const emailLimit = await checkRateLimit(`auth-email:${ip}:${normalizedEmail}`, 20, 5 * 60_000);
            if (!emailLimit.allowed) {
                return NextResponse.json(
                    {
                        code: 'RATE_LIMIT',
                        message: 'Too many attempts. Please wait a few minutes.',
                    },
                    { status: 429 }
                );
            }
        }
    }

    if (signupRestricted && isSignUpEmail) {
        const inviteCode = request.headers.get('x-invite-code');
        const access = validateSignupAccess({ email, inviteCode });
        if (!access.allowed) {
            return NextResponse.json(
                {
                    code: 'SIGNUP_RESTRICTED',
                    message: access.reason ?? 'Sign-up is currently restricted.',
                },
                { status: 403 }
            );
        }
    }

    return handler.POST(request, context);
}
