import { db } from "@/lib/db";
import { dailyLog, promiseLog, users } from "@/lib/db/schema";
import { eq, and, asc, desc, gte, lt, lte } from "drizzle-orm";
import { DailyLog, DailyLogWithRelations } from "@/lib/types";
import type { PromiseMarkValue } from "@/lib/validators";
import { normalizeDate, createOwnershipCondition, createOwnershipAndIdCondition, withDatabaseErrorHandling } from "@/lib/data-access/base";
import { randomUUID } from "crypto";
import { unstable_cache } from "next/cache";
import { stableDay } from "@/lib/date-utils";

function withStableDate<T extends { date: Date }>(log: T): T {
    return { ...log, date: stableDay(log.date) };
}

/**
 * Data Access Layer for Daily Logs
 * 
 * Direct database operations using Drizzle ORM.
 * No business logic - just CRUD operations.
 */

export const getDailyLogs = unstable_cache(
    async (userId: string, limit = 30): Promise<DailyLog[]> => {
        return await withDatabaseErrorHandling(
            async () => {
                const rows = await db.select()
                    .from(dailyLog)
                    .where(createOwnershipCondition(dailyLog.userId, userId))
                    .orderBy(desc(dailyLog.date))
                    .limit(limit);
                return rows.map(withStableDate);
            },
            "Failed to fetch daily logs"
        );
    },
    ['daily-logs-list'],
    { tags: ['daily-logs'], revalidate: 60 }
);

export const getDailyLogByDate = unstable_cache(
    async (userId: string, date: Date): Promise<DailyLogWithRelations | undefined> => {
        return await withDatabaseErrorHandling(
            async () => {
                const normalizedDate = normalizeDate(date);
                const row = await db.query.dailyLog.findFirst({
                    where: and(
                        createOwnershipCondition(dailyLog.userId, userId),
                        eq(dailyLog.date, normalizedDate)
                    ),
                    with: {
                        promiseLogs: true
                    }
                });
                return row ? withStableDate(row) : undefined;
            },
            "Failed to fetch daily log by date"
        );
    },
    ['daily-log-by-date'],
    { tags: ['daily-logs'], revalidate: 60 }
);

export const getDailyLogById = unstable_cache(
    async (id: string, userId: string): Promise<DailyLogWithRelations | undefined> => {
        return await withDatabaseErrorHandling(
            async () => {
                const row = await db.query.dailyLog.findFirst({
                    where: createOwnershipAndIdCondition(dailyLog.id, id, dailyLog.userId, userId),
                    with: {
                        promiseLogs: true
                    }
                });
                return row ? withStableDate(row) : undefined;
            },
            "Failed to fetch daily log by ID"
        );
    },
    ['daily-log-by-id'],
    { tags: ['daily-logs'], revalidate: 60 }
);

export const getTodayLogForUser = unstable_cache(
    async (userId: string, date: Date): Promise<DailyLogWithRelations | undefined> => {
        return await withDatabaseErrorHandling(
            async () => {
                const normalizedDate = normalizeDate(date);
                const row = await db.query.dailyLog.findFirst({
                    where: and(
                        eq(dailyLog.userId, userId),
                        eq(dailyLog.date, normalizedDate)
                    ),
                    with: {
                        promiseLogs: true
                    }
                });
                return row ? withStableDate(row) : undefined;
            },
            "Failed to fetch daily log by user ID and date"
        );
    },
    ['today-log'],
    { tags: ['daily-logs'], revalidate: 60 }
);


export async function deleteDailyLog(id: string, userId: string) {
    return await withDatabaseErrorHandling(
        async () => {
            return await db.transaction(async (tx) => {
                // Without this the day would be gone but its promises would still count as kept
                await tx.delete(promiseLog)
                    .where(and(eq(promiseLog.dailyLogId, id), eq(promiseLog.userId, userId)));
                return await tx.delete(dailyLog)
                    .where(createOwnershipAndIdCondition(dailyLog.id, id, dailyLog.userId, userId))
                    .returning();
            });
        },
        "Failed to delete daily log"
    );
}

/** Logs of a longer stretch, oldest first. */
export const getDailyLogsBetween = unstable_cache(
    async (userId: string, from: Date, to: Date): Promise<DailyLog[]> => {
        return await withDatabaseErrorHandling(
            async () => {
                const rows = await db.select()
                    .from(dailyLog)
                    .where(and(
                        createOwnershipCondition(dailyLog.userId, userId),
                        gte(dailyLog.date, from),
                        lte(dailyLog.date, to)
                    ))
                    .orderBy(asc(dailyLog.date));
                return rows.map(withStableDate);
            },
            "Failed to fetch daily logs"
        );
    },
    ['daily-logs-between'],
    { tags: ['daily-logs'], revalidate: 60 }
);

/** Logs from `weekStart` (a Monday, normalized) up to and including the Sunday after it. */
export const getWeekLogs = unstable_cache(
    async (userId: string, weekStart: Date): Promise<DailyLog[]> => {
        return await withDatabaseErrorHandling(
            async () => {
                const start = new Date(weekStart);
                const nextMonday = new Date(start);
                nextMonday.setDate(start.getDate() + 7);

                const rows = await db.select()
                    .from(dailyLog)
                    .where(and(
                        eq(dailyLog.userId, userId),
                        gte(dailyLog.date, start),
                        lt(dailyLog.date, nextMonday)
                    ))
                    .orderBy(desc(dailyLog.date));
                return rows.map(withStableDate);
            },
            "Failed to fetch week logs"
        );
    },
    ['week-logs'],
    { tags: ['daily-logs'], revalidate: 60 }
);

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The experiment and goal a day belongs to. Null when nothing was running. */
export type DayPlace = { sprintId: string; mainGoalId: string } | null;

/**
 * The row of a day, made when there is none.
 * The person is locked first, so two quick saves cannot make the same day twice.
 */
async function ensureDay(tx: Tx, userId: string, date: Date, place: DayPlace): Promise<DailyLog> {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const found = await tx.query.dailyLog.findFirst({ where: and(eq(dailyLog.userId, userId), eq(dailyLog.date, date)) });
    if (found) {
        // Written before an experiment started on the same day: it belongs to it from now on
        if (place && !found.sprintId) {
            await tx.update(dailyLog).set(place).where(eq(dailyLog.id, found.id));
            return { ...found, ...place };
        }
        return found;
    }
    const [made] = await tx.insert(dailyLog).values({ id: randomUUID(), userId, date, ...place }).returning();
    if (!made) throw new Error("Failed to create daily log");
    return made;
}

async function setMark(tx: Tx, userId: string, promiseId: string, day: Pick<DailyLog, "id" | "date">, completed: boolean) {
    await tx.insert(promiseLog).values({
        id: randomUUID(), userId, promiseId, date: day.date, dailyLogId: day.id, completed,
    }).onConflictDoUpdate({
        target: [promiseLog.promiseId, promiseLog.date],
        set: { completed, dailyLogId: day.id },
    });
}

/** The whole form of one day. */
export async function saveDailyAudit(
    userId: string,
    place: DayPlace,
    data: {
        date: Date;
        energy?: number | null;
        blockerTag?: string | null;
        win?: string;
        proof?: string;
        noticed?: string;
        note?: string;
        promiseCompletions: Record<string, boolean>;
    }
) {
    return await withDatabaseErrorHandling(
        async () => await db.transaction(async (tx) => {
            const day = await ensureDay(tx, userId, normalizeDate(data.date), place);
            await tx.update(dailyLog).set({
                ...(place && { mainGoalId: place.mainGoalId }),
                energy: data.energy ?? null,
                blockerTag: data.blockerTag ?? null,
                win: data.win || null,
                proof: data.proof || null,
                noticed: data.noticed || null,
                note: data.note || null,
                updatedAt: new Date(),
            }).where(eq(dailyLog.id, day.id));

            for (const [promiseId, completed] of Object.entries(data.promiseCompletions)) {
                await setMark(tx, userId, promiseId, day, completed);
            }
            return day.id;
        }),
        "Failed to save daily audit"
    );
}

/**
 * The end of a day on Today: energy, the win and one line. Everything else that was written stays.
 * `clean` are the promises to avoid something: finishing says that it did not happen, unless it was marked before.
 */
export async function finishDay(
    userId: string,
    place: DayPlace,
    data: { date: Date; energy?: number | null; win?: string; noticed?: string; clean: string[] }
) {
    return await withDatabaseErrorHandling(
        async () => await db.transaction(async (tx) => {
            const day = await ensureDay(tx, userId, normalizeDate(data.date), place);
            await tx.update(dailyLog)
                .set({
                    ...(data.energy !== undefined && { energy: data.energy }),
                    ...(data.win !== undefined && { win: data.win || null }),
                    ...(data.noticed !== undefined && { noticed: data.noticed || null }),
                    updatedAt: new Date(),
                })
                .where(eq(dailyLog.id, day.id));
            if (data.clean.length > 0) {
                await tx.insert(promiseLog).values(data.clean.map((promiseId) => ({
                    id: randomUUID(), userId, promiseId, date: day.date, dailyLogId: day.id, completed: true,
                }))).onConflictDoNothing();
            }
            return day.id;
        }),
        "Failed to finish the day"
    );
}

/**
 * Marks one promise on a day, without the rest of the log: 'kept', 'broken' (what should be avoided happened),
 * or 'none' to take the mark back. A mark makes it a logged day, so every screen counts it.
 * Taking the last mark back removes the day again, unless something was written about it.
 */
export async function markPromise(
    userId: string,
    data: { promiseId: string; place: NonNullable<DayPlace>; date: Date; mark: PromiseMarkValue }
) {
    return await withDatabaseErrorHandling(
        async () => {
            const date = normalizeDate(data.date);
            await db.transaction(async (tx) => {
                if (data.mark !== "none") {
                    const day = await ensureDay(tx, userId, date, data.place);
                    await setMark(tx, userId, data.promiseId, day, data.mark === "kept");
                    return;
                }

                // The same lock as ensureDay, so a day that is being finished is not deleted under it
                await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
                await tx.delete(promiseLog).where(and(
                    eq(promiseLog.userId, userId), eq(promiseLog.promiseId, data.promiseId), eq(promiseLog.date, date)
                ));
                const log = await tx.query.dailyLog.findFirst({ where: and(eq(dailyLog.userId, userId), eq(dailyLog.date, date)) });
                if (!log) return;
                const written = log.proof || log.noticed || log.note || log.win || log.drain || log.blockerTag
                    || log.energy !== null || log.proofOfWork || log.priorities;
                const left = await tx.query.promiseLog.findFirst({ where: eq(promiseLog.dailyLogId, log.id) });
                if (!written && !left) await tx.delete(dailyLog).where(eq(dailyLog.id, log.id));
            });
        },
        "Failed to mark the promise"
    );
}
