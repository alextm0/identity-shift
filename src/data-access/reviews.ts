import { db } from "@/lib/db";
import { weeklyReview, monthlyReview } from "@/lib/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { WeeklyReview, NewWeeklyReview, MonthlyReview, NewMonthlyReview } from "@/lib/types";
import { createOwnershipCondition, createOwnershipAndIdCondition, withDatabaseErrorHandling } from "@/lib/data-access/base";
import { unstable_cache } from "next/cache";

/**
 * Data Access Layer for Reviews
 * 
 * Direct database operations using Drizzle ORM.
 * No business logic - just CRUD operations.
 */

// Weekly Reviews
export const getWeeklyReviews = unstable_cache(
    async (userId: string): Promise<WeeklyReview[]> => {
        return await withDatabaseErrorHandling(
            async () => {
                return await db.select()
                    .from(weeklyReview)
                    .where(createOwnershipCondition(weeklyReview.userId, userId))
                    .orderBy(desc(weeklyReview.weekEndDate));
            },
            "Failed to fetch weekly reviews"
        );
    },
    ['weekly-reviews-list-2'],
    { tags: ['reviews'] }
);

export const getWeeklyReviewById = unstable_cache(
    async (id: string, userId: string): Promise<WeeklyReview | undefined> => {
        return await withDatabaseErrorHandling(
            async () => {
                return (await db.select()
                    .from(weeklyReview)
                    .where(createOwnershipAndIdCondition(weeklyReview.id, id, weeklyReview.userId, userId))
                    .limit(1))[0];
            },
            "Failed to fetch weekly review by ID"
        );
    },
    ['weekly-review-by-id'],
    { tags: ['reviews'] }
);

export async function createWeeklyReview(data: NewWeeklyReview) {
    return await withDatabaseErrorHandling(
        async () => {
            return await db.insert(weeklyReview).values(data).returning();
        },
        "Failed to create weekly review"
    );
}

export async function updateWeeklyReview(id: string, userId: string, data: Partial<NewWeeklyReview>) {
    return await withDatabaseErrorHandling(
        async () => {
            return await db.update(weeklyReview)
                .set(data)
                .where(createOwnershipAndIdCondition(weeklyReview.id, id, weeklyReview.userId, userId))
                .returning();
        },
        "Failed to update weekly review"
    );
}

// Monthly Reviews
export const getMonthlyReviews = unstable_cache(
    async (userId: string): Promise<MonthlyReview[]> => {
        return await withDatabaseErrorHandling(
            async () => {
                return await db.select()
                    .from(monthlyReview)
                    .where(createOwnershipCondition(monthlyReview.userId, userId))
                    .orderBy(desc(monthlyReview.createdAt));
            },
            "Failed to fetch monthly reviews"
        );
    },
    ['monthly-reviews-list'],
    { tags: ['reviews'] }
);

export const getMonthlyReviewById = unstable_cache(
    async (id: string, userId: string): Promise<MonthlyReview | undefined> => {
        return await withDatabaseErrorHandling(
            async () => {
                return (await db.select()
                    .from(monthlyReview)
                    .where(createOwnershipAndIdCondition(monthlyReview.id, id, monthlyReview.userId, userId))
                    .limit(1))[0];
            },
            "Failed to fetch monthly review by ID"
        );
    },
    ['monthly-review-by-id'],
    { tags: ['reviews'] }
);

/** One review per month: saving the same month again changes the one that is there. */
export async function saveMonthlyReview(data: NewMonthlyReview): Promise<string> {
    return await withDatabaseErrorHandling(
        async () => {
            const [saved] = await db.select({ id: monthlyReview.id })
                .from(monthlyReview)
                .where(and(eq(monthlyReview.userId, data.userId), eq(monthlyReview.month, data.month)))
                .orderBy(desc(monthlyReview.createdAt))
                .limit(1);
            if (!saved) {
                await db.insert(monthlyReview).values(data);
                return data.id;
            }
            const { id: _id, createdAt: _createdAt, ...changes } = data;
            await updateMonthlyReview(saved.id, data.userId, changes);
            return saved.id;
        },
        "Failed to save monthly review"
    );
}

export async function updateMonthlyReview(id: string, userId: string, data: Partial<NewMonthlyReview>) {
    return await withDatabaseErrorHandling(
        async () => {
            return await db.update(monthlyReview)
                .set(data)
                .where(createOwnershipAndIdCondition(monthlyReview.id, id, monthlyReview.userId, userId))
                .returning();
        },
        "Failed to update monthly review"
    );
}

