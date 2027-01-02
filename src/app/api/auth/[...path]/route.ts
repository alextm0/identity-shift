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

export async function POST(
    request: NextRequest,
    context: { params: Promise<{ path: string[] }> }
) {
    const ip = clientIp(request);
    const limit = await checkRateLimit(`auth-post:${ip}`, 30, 5 * 60_000);
    if (!limit.allowed) {
        return NextResponse.json(
            {
                code: 'RATE_LIMIT',
                message: 'Too many attempts. Please wait a few minutes.',
            },
            { status: 429 }
        );
    }

    if (request.nextUrl.pathname.endsWith('/sign-up/email') && isSignupRestricted()) {
        let email: string | undefined;
        try {
            const body = (await request.clone().json()) as { email?: unknown };
            if (typeof body?.email === 'string') {
                email = body.email;
            }
        } catch {
            // Invalid or non-JSON body: let validation or auth handler reject it
        }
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
