'use server';

/**
 * Server Actions for Daily Logs
 * 
 * Following Next.js authentication patterns:
 * https://nextjs.org/docs/app/guides/authentication
 * 
 * Security:
 * - Verifies user session before proceeding
 * - Ensures user can only save logs to their own active sprint
 * - All data is filtered by authenticated userId
 */

import { revalidateTag } from "next/cache";
import { revalidateDashboard } from "@/lib/revalidate";
import { getDailyLogById, deleteDailyLog, saveDailyAudit } from "@/data-access/daily-logs";
import { logPromiseCompletion } from "@/data-access/promises";
import { getActiveSprint } from "@/data-access/sprints";
import { DailyAuditSchema, QuickPromiseLogSchema } from "@/lib/validators";
import { NotFoundError, BusinessRuleError } from "@/lib/errors";
import { sanitizeText } from "@/lib/sanitize";
import { success } from "@/lib/actions/result";
import { createAction, createActionWithoutValidation } from "@/lib/actions/middleware";


export const deleteDailyLogAction = createActionWithoutValidation(
    async (userId, logId: string) => {
        // Verify ownership
        const log = await getDailyLogById(logId, userId);
        if (!log) {
            throw new NotFoundError("Daily log not found");
        }

        await deleteDailyLog(logId, userId);

        revalidateTag("daily-logs", { expire: 0 });
        revalidateTag("dashboard", { expire: 0 });

        return success(
            { deleted: true },
            { message: "Daily log deleted successfully" }
        );
    },
    {
        rateLimit: { key: 'delete-log', limit: 10, windowMs: 60000 },
        errorMessage: "Failed to delete daily log. Please try again."
    }
);


export const saveDailyAuditAction = createAction(
    DailyAuditSchema,
    async (userId, validated) => {
        const activeSprint = await getActiveSprint(userId);
        if (!activeSprint) {
            throw new BusinessRuleError("Start an experiment first, then log your day.");
        }

        // Validate that mainGoalId belongs to the active sprint
        const goalExists = activeSprint.goals.some(goal => goal.id === validated.mainGoalId);
        if (!goalExists) {
            throw new BusinessRuleError("That goal is not part of your current experiment.");
        }

        // Only this person's own promises: ids come from the browser
        const ownIds = new Set(activeSprint.goals.flatMap(goal => goal.promises.map(p => p.id)));
        const promiseCompletions = Object.fromEntries(
            Object.entries(validated.promiseCompletions).filter(([id]) => ownIds.has(id))
        );

        const logId = await saveDailyAudit(
            userId,
            activeSprint.id,
            {
                date: validated.date,
                mainGoalId: validated.mainGoalId,
                energy: validated.energy,
                blockerTag: validated.blockerTag,
                proof: sanitizeText(validated.proof?.trim(), 280),
                noticed: sanitizeText(validated.noticed?.trim(), 280),
                note: validated.note,
                promiseCompletions
            }
        );

        revalidateDashboard();
        revalidateTag("daily-logs", { expire: 0 });
        revalidateTag("active-sprint", { expire: 0 });

        return success(
            { id: logId },
            {
                message: "Daily audit saved successfully",
                redirect: "dashboard"
            }
        );
    },
    {
        rateLimit: { key: 'save-daily-audit', limit: 20, windowMs: 60000 },
        errorMessage: "Could not save your day. Please try again.",
        returnErrors: true
    }
);

export const logPromiseCompletionAction = createAction(
    QuickPromiseLogSchema,
    async (userId, validated) => {
        // Find if there is an active sprint - not strictly required for logging if we just use promiseId,
        // but promise belongs to a sprint.
        // logPromiseCompletion handles logic.

        await logPromiseCompletion(
            validated.promiseId,
            validated.date,
            validated.completed,
            userId,
            undefined // dailyLogId - simplified log doesn't attach to full audit initially
        );

        // Revalidate to show updated counters
        revalidateDashboard();

        return success(
            { logged: true },
            { message: validated.completed ? "Promise completed" : "Promise unchecked" }
        );
    },
    {
        rateLimit: { key: 'log-promise', limit: 60, windowMs: 60000 },
        errorMessage: "Failed to log promise"
    }
);
