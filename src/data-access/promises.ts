import { db } from "@/lib/db";
import { promise, promiseLog, sprint } from "@/lib/db/schema";
import { eq, and, asc, gte, lte, inArray } from "drizzle-orm";
import { startOfWeek, endOfWeek } from "date-fns";
import { normalizeDate, withDatabaseErrorHandling } from "@/lib/data-access/base";
import { unstable_cache } from "next/cache";

import { NotFoundError } from "@/lib/errors";
import type { PromiseLook } from "@/lib/promise-look";
import { stableDay } from "@/lib/date-utils";
import type { Archivable, ArchiveChange } from "@/use-cases/archive";

export const getPromisesForSprint = unstable_cache(
    async (sprintId: string) => {
        return await db.query.promise.findMany({
            where: eq(promise.sprintId, sprintId),
            with: {
                sprintGoal: true,
            },
            orderBy: asc(promise.sortOrder),
        });
    },
    ['promises-for-sprint'],
    { tags: ['active-sprint'] }
);

export const getScheduledPromisesForDate = unstable_cache(
    async (sprintId: string, date: Date) => {
        // Fetch all promises for the sprint
        const normalizedDate = normalizeDate(date);

        return await db.query.promise.findMany({
            where: eq(promise.sprintId, sprintId),
            with: {
                sprintGoal: true,
                logs: {
                    where: eq(promiseLog.date, normalizedDate), // Ensure we only get log for this day
                    limit: 1,
                }
            },
            orderBy: asc(promise.sortOrder),
        });
    },
    ['scheduled-promises-for-date'],
    { tags: ['active-sprint', 'daily-logs'] }
);

export const getPromiseLogsForWeek = unstable_cache(
    async (promiseId: string, weekStart: Date) => {
        const start = startOfWeek(weekStart, { weekStartsOn: 1 });
        const end = endOfWeek(weekStart, { weekStartsOn: 1 });
        return await db.query.promiseLog.findMany({
            where: and(
                eq(promiseLog.promiseId, promiseId),
                gte(promiseLog.date, start),
                lte(promiseLog.date, end)
            )
        });
    },
    ['promise-logs-for-week'],
    { tags: ['active-sprint', 'daily-logs'] }
);

export const getPromiseLogsForSprint = unstable_cache(
    async (sprintId: string) => {
        // Get all promises for sprint first
        const promises = await db.query.promise.findMany({
            where: eq(promise.sprintId, sprintId),
            columns: { id: true }
        });

        if (promises.length === 0) return [];

        const promiseIds = promises.map(p => p.id);

        return await db.query.promiseLog.findMany({
            where: inArray(promiseLog.promiseId, promiseIds),
            orderBy: asc(promiseLog.date)
        });
    },
    ['promise-logs-for-sprint'],
    { tags: ['active-sprint'] }
);

export const getPromiseLogsForDateRange = unstable_cache(
    async (userId: string, startDate: Date, endDate: Date) => {
        const rows = await db.query.promiseLog.findMany({
            where: and(
                eq(promiseLog.userId, userId),
                gte(promiseLog.date, startDate),
                lte(promiseLog.date, endDate)
            ),
            orderBy: asc(promiseLog.date)
        });
        return rows.map(r => ({ ...r, date: stableDay(r.date) }));
    },
    ['promise-logs-for-date-range'],
    { tags: ['active-sprint', 'daily-logs'] }
);

/** Colour, icon and view of one of the person's own promises. */
export async function setPromiseLook(userId: string, promiseId: string, look: PromiseLook) {
    const own = db.select({ id: sprint.id }).from(sprint).where(eq(sprint.userId, userId));
    const changed = await db.update(promise)
        .set(look)
        .where(and(eq(promise.id, promiseId), inArray(promise.sprintId, own)))
        .returning({ id: promise.id });
    if (changed.length === 0) throw new NotFoundError("Promise not found");
}

/**
 * Archives one of the person's own promises or brings it back, by the rule that is given. When it says no, nothing is
 * saved. The experiment is locked meanwhile, so that two changes at once can't end in four promises or in none.
 */
export async function changeArchive(
    userId: string, promiseId: string, today: string, rule: (promises: Archivable[], answeredToday: boolean) => ArchiveChange
): Promise<ArchiveChange> {
    return await withDatabaseErrorHandling(
        async () => await db.transaction(async (tx) => {
            const [own] = await tx.select({ sprintId: sprint.id })
                .from(sprint)
                .innerJoin(promise, eq(promise.sprintId, sprint.id))
                .where(and(eq(promise.id, promiseId), eq(sprint.userId, userId), eq(sprint.active, true)))
                .for("update", { of: sprint });
            if (!own) throw new NotFoundError("That promise is not part of a running experiment");

            const promises = await tx.select({ id: promise.id, archivedOn: promise.archivedOn }).from(promise).where(eq(promise.sprintId, own.sprintId));
            const answers = await tx.select({ id: promiseLog.id }).from(promiseLog)
                .where(and(eq(promiseLog.promiseId, promiseId), eq(promiseLog.date, normalizeDate(new Date(`${today}T10:00:00Z`)))));

            const change = rule(promises, answers.length > 0);
            if ('archivedOn' in change) {
                await tx.update(promise).set({ archivedOn: change.archivedOn, updatedAt: new Date() }).where(eq(promise.id, promiseId));
            }
            return change;
        }),
        "Failed to archive the promise"
    );
}
