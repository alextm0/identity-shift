
import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
    server: {
        DATABASE_URL: z.string().url(),
        NEON_AUTH_BASE_URL: z.string().url(),
        NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
        RATE_LIMIT_FAIL_OPEN: z.string().transform((v) => v === 'true').default(false),
        ADMIN_EMAILS: z.string().optional(),
        FEEDBACK_WEBHOOK_URL: z.string().url().optional(),
        SIGNUP_INVITE_CODE: z.string().min(4).optional(),
        ALLOWED_SIGNUP_EMAILS: z.string().optional(),
        ALLOW_SEARCH_INDEXING: z.string().transform((v) => v === 'true').default(false),
    },
    client: {
        NEXT_PUBLIC_NEON_AUTH_BASE_URL: z.string().url(),
        NEXT_PUBLIC_NEON_AUTH_URL: z.string().url(),
    },
    runtimeEnv: {
        DATABASE_URL: process.env.DATABASE_URL,
        NEON_AUTH_BASE_URL: process.env.NEON_AUTH_BASE_URL,
        NODE_ENV: process.env.NODE_ENV,
        RATE_LIMIT_FAIL_OPEN: process.env.RATE_LIMIT_FAIL_OPEN,
        ADMIN_EMAILS: process.env.ADMIN_EMAILS,
        FEEDBACK_WEBHOOK_URL: process.env.FEEDBACK_WEBHOOK_URL,
        SIGNUP_INVITE_CODE: process.env.SIGNUP_INVITE_CODE,
        ALLOWED_SIGNUP_EMAILS: process.env.ALLOWED_SIGNUP_EMAILS,
        ALLOW_SEARCH_INDEXING: process.env.ALLOW_SEARCH_INDEXING,
        NEXT_PUBLIC_NEON_AUTH_BASE_URL: process.env.NEXT_PUBLIC_NEON_AUTH_BASE_URL,
        NEXT_PUBLIC_NEON_AUTH_URL: process.env.NEXT_PUBLIC_NEON_AUTH_URL,
    },
    skipValidation: !!process.env.SKIP_ENV_VALIDATION,
    emptyStringAsUndefined: true,
});
