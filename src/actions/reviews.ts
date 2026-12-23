'use server';

/**
 * Server Actions for Reviews
 * 
 * Following Next.js authentication patterns:
 * https://nextjs.org/docs/app/guides/authentication
 * 
 * Security:
 * - Verifies user session before proceeding
 * - Ensures user can only create/manage their own reviews
 * - All data is filtered by authenticated userId
 */

import { revalidateTag } from "next/cache";
import { getMonthlyReviewById, saveMonthlyReview, saveWeeklyReview, updateMonthlyReview } from "@/data-access/reviews";
import { sanitizeText } from "@/lib/sanitize";
import { randomUUID } from "crypto";
import { MonthlyReviewFormSchema, WeekReviewSchema } from "@/lib/validators";
import { NotFoundError } from "@/lib/errors";
import { success, failure } from "@/lib/actions/result";
import { revalidateDashboard } from "@/lib/revalidate";
import { getWeekNumbers } from "@/queries/week-review";
import { createAction, createActionWithParam } from "@/lib/actions/middleware";

/** One review per week: saving again changes it. */
export const saveWeekReviewAction = createAction(
    WeekReviewSchema,
    async (userId, { week, oneChange, changeText, lastChange, shareLine }) => {
        const { numbers, sprintId } = await getWeekNumbers(userId, week);
        const id = await saveWeeklyReview(userId, week, {
            ...numbers,
            sprintId,
            oneChange,
            changeText: changeText ? sanitizeText(changeText, 160) : null,
            lastChange,
            shareLine: shareLine ? sanitizeText(shareLine, 400) : null,
        });

        revalidateDashboard();
        revalidateTag("reviews", { expire: 0 });
        return success({ id }, { message: "Review saved" });
    },
    {
        rateLimit: { key: 'save-weekly-review', limit: 20, windowMs: 3600000 },
        errorMessage: "Could not save the review. Please try again.",
        returnErrors: true
    }
);

export const createMonthlyReviewAction = createAction(
    MonthlyReviewFormSchema,
    async (userId, validated) => {
        // Validate sprint ownership
        if (validated.sprintId) {
            const { getSprintById } = await import("@/data-access/sprints");
            const sprint = await getSprintById(validated.sprintId, userId);
            if (!sprint) {
                return failure("Experiment not found", "SPRINT_NOT_FOUND", 404);
            }
        }

        // What was not sent stays as it is saved: the rating comes first, on its own
        const words = (text: string | undefined, max: number) => (text === undefined ? undefined : sanitizeText(text, max) || null);
        const reviewId = await saveMonthlyReview({
            id: randomUUID(),
            userId,
            sprintId: validated.sprintId,
            month: validated.month,
            whoWereYou: words(validated.whoWereYou, 5000),
            desiredIdentity: validated.desiredIdentity,
            perceivedProgress: validated.perceivedProgress,
            actualProgress: validated.actualProgress,
            oneChange: words(validated.oneChange, 2000),
            createdAt: new Date(),
        });

        revalidateTag("reviews", { expire: 0 });
        revalidateTag("dashboard", { expire: 0 });

        return success(
            { id: reviewId },
            {
                message: "Monthly review saved successfully",
                redirect: "monthly"
            }
        );
    },
    {
        rateLimit: { key: 'create-monthly-review', limit: 20, windowMs: 3600000 },
        errorMessage: "Failed to save monthly review. Please try again.",
        returnErrors: true
    }
);

export const updateMonthlyReviewAction = createActionWithParam(
    MonthlyReviewFormSchema.partial(),
    async (userId, reviewId: string, validated) => {
        // Verify ownership
        const review = await getMonthlyReviewById(reviewId, userId);
        if (!review) {
            throw new NotFoundError("Monthly review not found");
        }

        await updateMonthlyReview(reviewId, userId, validated);

        revalidateTag("reviews", { expire: 0 });
        revalidateTag("dashboard", { expire: 0 });

        return success(
            { id: reviewId },
            {
                message: "Monthly review updated successfully",
                redirect: "monthly"
            }
        );
    },
    {
        rateLimit: { key: 'update-monthly-review', limit: 5, windowMs: 3600000 },
        errorMessage: "Failed to update monthly review. Please try again."
    }
);

