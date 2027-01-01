'use server';

import { db } from "@/lib/db";
import { session } from "@/lib/db/schema";
import { eq, ne, and } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { deleteAccountData } from "@/data-access/account";
import { createActionWithoutValidation } from "@/lib/actions/middleware";
import { success } from "@/lib/actions/result";
import { BusinessRuleError } from "@/lib/errors";
import { getRequiredSession } from "@/lib/auth/server";

/**
 * Get all active sessions for the current user
 */
export const getUserSessionsAction = createActionWithoutValidation(
    async (userId) => {
        const sessions = await db
            .select({
                id: session.id,
                createdAt: session.createdAt,
                ipAddress: session.ipAddress,
                userAgent: session.userAgent,
                expiresAt: session.expiresAt,
            })
            .from(session)
            .where(eq(session.userId, userId))
            .orderBy(session.createdAt);

        return success({ sessions });
    },
    {
        errorMessage: "Failed to fetch user sessions"
    }
);

/**
 * Revoke a specific session
 */
export const revokeSessionAction = createActionWithoutValidation<void, [string]>(
    async (userId, sessionId) => {
        // Ensure user owns the session
        const existingSession = await db.query.session.findFirst({
            where: and(
                eq(session.id, sessionId),
                eq(session.userId, userId)
            )
        });

        if (!existingSession) {
            throw new BusinessRuleError("Session not found or not owned by user");
        }

        // Delete the session
        await db
            .delete(session)
            .where(eq(session.id, sessionId));

        revalidatePath("/account/settings/account");
        return success(undefined, { message: "Session revoked successfully" });
    },
    {
        errorMessage: "Failed to revoke session"
    }
);

/**
 * Revoke all active sessions except the current one
 */
export const revokeOtherSessionsAction = createActionWithoutValidation(
    async (userId) => {
        // Get current session to exclude it
        const currentSession = await getRequiredSession();

        // Delete all OTHER sessions for the user
        await db
            .delete(session)
            .where(
                and(
                    eq(session.userId, userId),
                    ne(session.id, currentSession.id)
                )
            );

        revalidatePath("/account/settings/account");
        return success(undefined, { message: "All other sessions revoked successfully" });
    },
    {
        errorMessage: "Failed to revoke other sessions"
    }
);

/** Every tag under which something a person wrote may be cached. */
const CACHED = ["active-sprint", "daily-logs", "dashboard", "imports", "planning", "reviews", "settings", "sprints", "yearly-reviews"];

/** Removes the account and everything in it. The person types their email to say they mean it. */
export const deleteAccountAction = createActionWithoutValidation<void, [string]>(
    async (userId, typed) => {
        const { user } = await getRequiredSession();
        if (String(typed).trim().toLowerCase() !== user.email.toLowerCase()) {
            throw new BusinessRuleError("That is not the email of this account.");
        }

        await deleteAccountData(userId, user.email);

        for (const tag of CACHED) revalidateTag(tag, { expire: 0 });
        // The session is gone with the account, so the browser forgets it too
        const jar = await cookies();
        for (const { name } of jar.getAll()) {
            if (!name.includes("neon-auth")) continue;
            // Neon Auth sets the secure ones as partitioned, and a browser keeps one that is not cleared the same way
            const secure = name.startsWith("__Secure-");
            jar.set(name, "", { maxAge: 0, path: "/", httpOnly: true, secure, ...(secure && { sameSite: "none", partitioned: true }) });
        }
        return success(undefined);
    },
    {
        errorMessage: "Could not delete the account. Nothing was removed.",
        returnErrors: true,
        rateLimit: { key: "delete-account", limit: 5, windowMs: 60_000 },
    }
);
