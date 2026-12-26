'use server';

/**
 * Server Actions for Daily Logs
 * 
 * Following Next.js authentication patterns:
 * https://nextjs.org/docs/app/guides/authentication
 * 
 * Security:
 * - Verifies user session before proceeding
 * - A day is only ever saved under the person's own experiment and promises
 * - All data is filtered by authenticated userId
 */

import { revalidateTag } from "next/cache";
import { revalidateDashboard } from "@/lib/revalidate";
import { getDailyLogById, deleteDailyLog, finishDay, markPromise, saveDailyAudit } from "@/data-access/daily-logs";
import { isAvoid } from "@/use-cases/commitments";
import { getSprints } from "@/data-access/sprints";
import { DailyAuditSchema, FinishDaySchema, MAX_WIN, QuickPromiseLogSchema } from "@/lib/validators";
import { NotFoundError, BusinessRuleError } from "@/lib/errors";
import { dayKey, toStoredDay } from "@/lib/date-utils";
import { getUserNow } from "@/lib/user-time-zone";
import { sanitizeText } from "@/lib/sanitize";
import { otherAvoidParts, promisesOnDay, sprintsOnDay, stillOpen } from "@/use-cases/day";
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


/** The experiments that ran on a day, the place of the day in the first one, and the promises that Today asks about. */
async function dayInRecord(userId: string, date: Date) {
    const day = dayKey(date);
    if (day > dayKey(toStoredDay(await getUserNow(userId)))) {
        throw new BusinessRuleError("That day has not come yet.");
    }
    const sprints = sprintsOnDay(await getSprints(userId), day);
    const [sprint] = sprints;
    const goal = sprint?.goals[0];
    return {
        sprint,
        sprints,
        place: sprint && goal ? { sprintId: sprint.id, mainGoalId: goal.id } : null,
        promises: sprints.filter((s) => s === sprint || s.active).flatMap((s) => promisesOnDay(s, day)),
    };
}

function revalidateDay() {
    revalidateDashboard();
    revalidateTag("daily-logs", { expire: 0 });
}

/** The whole form of a day. Works on any past day, with or without an experiment. */
export const saveDailyAuditAction = createAction(
    DailyAuditSchema,
    async (userId, validated) => {
        const { sprint, sprints, place } = await dayInRecord(userId, validated.date);
        const goals = sprint?.goals ?? [];
        // One experiment can end on the day the next one starts, and the page asks about both
        const promises = sprints.flatMap((s) => s.goals.flatMap((goal) => goal.promises));

        // The focus of the day has to be one of the goals of that experiment
        const chosen = goals.find((goal) => goal.id === validated.mainGoalId);
        if (validated.mainGoalId && goals.length > 1 && !chosen) {
            throw new BusinessRuleError("That goal is not part of your experiment.");
        }

        // Only this person's own promises: ids come from the browser
        const ownIds = new Set(promises.map((p) => p.id));
        const promiseCompletions = Object.fromEntries(
            Object.entries(validated.promiseCompletions).filter(([id]) => ownIds.has(id))
        );

        // What the form left out stays as it is
        const line = (words: string | undefined, max: number) => (words === undefined ? undefined : sanitizeText(words.trim(), max));
        const logId = await saveDailyAudit(userId, place && chosen ? { ...place, mainGoalId: chosen.id } : place, {
            date: validated.date,
            energy: validated.energy,
            blockerTag: validated.blockerTag,
            win: line(validated.win, MAX_WIN),
            proof: line(validated.proof, 280),
            noticed: line(validated.noticed, 280),
            note: validated.note,
            promiseCompletions,
            clean: (validated.clean ?? []).filter((id) => promises.some((p) => p.id === id && isAvoid(p))),
            others: otherAvoidParts(sprints),
        }, Object.fromEntries(promises.flatMap((p) => (p.target ? [[p.id, p.target]] : []))));

        revalidateDay();
        return success({ id: logId }, { message: "Daily audit saved successfully", redirect: "dashboard" });
    },
    {
        rateLimit: { key: 'save-daily-audit', limit: 20, windowMs: 60000 },
        errorMessage: "Could not save your day. Please try again.",
        returnErrors: true
    }
);

/** The end of the day on Today. What should be avoided and was not marked counts as avoided from here on. */
export const finishDayAction = createAction(
    FinishDaySchema,
    async (userId, { date, energy, win, noticed, proof, blockerTag }) => {
        const { place, promises, sprints } = await dayInRecord(userId, date);
        const clean = stillOpen(promises, []); // a day that was marked before keeps its mark
        await finishDay(userId, place, {
            date, energy, blockerTag, clean, others: otherAvoidParts(sprints),
            win: win === undefined ? undefined : sanitizeText(win.trim(), MAX_WIN),
            noticed: noticed === undefined ? undefined : sanitizeText(noticed.trim(), 280),
            proof: proof === undefined ? undefined : sanitizeText(proof.trim(), 280),
        });

        revalidateDay();
        return success({ clean });
    },
    {
        rateLimit: { key: 'finish-day', limit: 30, windowMs: 60000 },
        errorMessage: "Could not save your day. Please try again.",
        returnErrors: true
    }
);

/** One tap on a promise, for today or a day that was forgotten. */
export const markPromiseAction = createAction(
    QuickPromiseLogSchema,
    async (userId, { promiseId, date, mark, amount, add }) => {
        const { sprints } = await dayInRecord(userId, date);
        const holds = (goal: { promises: { id: string }[] }) => goal.promises.some((p) => p.id === promiseId);
        const sprint = sprints.find((s) => s.goals.some(holds));
        const goal = sprint?.goals.find(holds);
        if (!sprint || !goal) throw new NotFoundError("That promise is not part of an experiment on that day.");

        // With a target, "kept" means all of it, and an amount decides the mark by itself
        const target = goal.promises.find((p) => p.id === promiseId)?.target;
        if (add !== undefined && !target) throw new BusinessRuleError("That promise is not counted any more.");
        const done = amount ?? (mark === "kept" ? target : undefined);
        const others = otherAvoidParts(sprints)[promiseId];
        const total = await markPromise(userId, {
            ...(others && { others }),
            promiseId, place: { sprintId: sprint.id, mainGoalId: goal.id }, date, mark,
            ...(target && add !== undefined ? { amount: { add, target } } : target && done != null && { amount: { done, target } }),
        });

        revalidateDay();
        return success({ mark, amount: total });
    },
    {
        rateLimit: { key: 'mark-promise', limit: 60, windowMs: 60000 },
        errorMessage: "Could not save that. Please try again.",
        returnErrors: true
    }
);
