import { db } from "@/lib/db";
import { weeklyReview, monthlyReview, users } from "@/lib/db/schema";
import { randomUUID } from "crypto";
import { addDays, subDays } from "date-fns";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { WeeklyReview, NewWeeklyReview, MonthlyReview, NewMonthlyReview } from "@/lib/types";
import { createOwnershipCondition, createOwnershipAndIdCondition, withDatabaseErrorHandling } from "@/lib/data-access/base";
import { reviewWeek } from "@/use-cases/week-review";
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

type WeekReviewValues = Omit<NewWeeklyReview, "id" | "userId" | "weekEndDate" | "createdAt">;

/** Saves the review of the week that ends on this Sunday (YYYY-MM-DD). A week has one review, so a second save changes it. */
export async function saveWeeklyReview(userId: string, week: string, values: WeekReviewValues): Promise<string> {
    return await withDatabaseErrorHandling(
        async () => {
            const near = new Date(`${week}T10:00:00Z`);
            return await db.transaction(async (tx) => {
                // Two saves at the same moment would both see no review: one waits for the other
                await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
                const saved = await tx.select({ id: weeklyReview.id, weekEndDate: weeklyReview.weekEndDate })
                    .from(weeklyReview)
                    .where(and(eq(weeklyReview.userId, userId), gte(weeklyReview.weekEndDate, subDays(near, 2)), lte(weeklyReview.weekEndDate, addDays(near, 2))));
                const same = saved.find((review) => reviewWeek(review.weekEndDate) === week);
                if (same) {
                    await tx.update(weeklyReview).set(values)
                        .where(createOwnershipAndIdCondition(weeklyReview.id, same.id, weeklyReview.userId, userId));
                    return same.id;
                }
                const id = randomUUID();
                await tx.insert(weeklyReview).values({ ...values, id, userId, weekEndDate: near });
                return id;
            });
        },
        "Failed to save the weekly review"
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

