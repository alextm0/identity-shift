import { db } from "@/lib/db";
import { weeklyReview, monthlyReview } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
import { WeeklyReview, MonthlyReview } from "@/lib/types";
import { createOwnershipCondition, withDatabaseErrorHandling } from "@/lib/data-access/base";
import { unstable_cache } from "next/cache";

/**
 * Data Access Layer for Reviews
 * 
 * The app no longer asks for weekly and monthly answers. What was saved stays, and is read for the export.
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
