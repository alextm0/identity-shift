import { eq, like, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
    auditLog, authUser, dailyLog, feedback, feeling, habitDay, monthlyReview, planning, promiseAmount, promiseLog,
    promiseNote, rateLimit, sprint, users, verification, weeklyReview, yearlyReview,
} from "@/lib/db/schema";

/**
 * Removes a person and everything they wrote, all or nothing.
 * Goals and promises go with their experiment, and sessions and passwords with the sign-in account.
 */
export async function deleteAccountData(userId: string, email: string): Promise<void> {
    await db.transaction(async (tx) => {
        // Children first: most of these tables only refuse to lose their parent
        const owned = [
            feedback, promiseNote, promiseAmount, promiseLog, habitDay, feeling, dailyLog,
            weeklyReview, monthlyReview, sprint, planning, yearlyReview, auditLog,
        ];
        for (const table of owned) await tx.delete(table).where(eq(table.userId, userId));
        // Counters are kept under "action:userId"
        await tx.delete(rateLimit).where(like(rateLimit.key, `%:${userId}`));
        // Reset links that were asked for and never used
        await tx.delete(verification).where(or(eq(verification.value, userId), eq(verification.identifier, email)));
        await tx.delete(users).where(eq(users.id, userId));
        await tx.delete(authUser).where(eq(authUser.id, userId));
    });
}
