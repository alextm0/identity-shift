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
import { getDailyLogById, deleteDailyLog, markPromise, saveDailyAudit } from "@/data-access/daily-logs";
import { getActiveSprint, getActiveSprints } from "@/data-access/sprints";
import { DailyAuditSchema, QuickPromiseLogSchema } from "@/lib/validators";
import { NotFoundError, BusinessRuleError } from "@/lib/errors";
import { appNow, dayKey, toStoredDay } from "@/lib/date-utils";
import { getUserTimeZone } from "@/lib/user-time-zone";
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

/** One tap on Today: the promise was kept, or it was not after all. */
export const markPromiseAction = createAction(
    QuickPromiseLogSchema,
    async (userId, { promiseId, date, completed }) => {
        const day = dayKey(date);
        if (day > dayKey(toStoredDay(appNow(await getUserTimeZone())))) {
            throw new BusinessRuleError("That day has not come yet.");
        }

        const sprints = await getActiveSprints(userId);
        const sprint = sprints.find((s) => s.goals.some((g) => g.promises.some((p) => p.id === promiseId)));
        const goal = sprint?.goals.find((g) => g.promises.some((p) => p.id === promiseId));
        if (!sprint || !goal) throw new NotFoundError("That promise is not part of a running experiment.");
        if (day < dayKey(sprint.startDate) || day > dayKey(sprint.endDate)) {
            throw new BusinessRuleError("The experiment does not run on that day.");
        }

        await markPromise(userId, { promiseId, sprintId: sprint.id, sprintGoalId: goal.id, date, kept: completed });

        revalidateDashboard();
        revalidateTag("daily-logs", { expire: 0 });

        return success({ kept: completed });
    },
    {
        rateLimit: { key: 'mark-promise', limit: 60, windowMs: 60000 },
        errorMessage: "Could not save that. Please try again.",
        returnErrors: true
    }
);
