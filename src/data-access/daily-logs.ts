import { db } from "@/lib/db";
import { dailyLog, promiseLog } from "@/lib/db/schema";
import { eq, and, asc, desc, gte, lt, lte } from "drizzle-orm";
import { DailyLog, DailyLogWithRelations } from "@/lib/types";
import { ProofOfWork } from "@/lib/validators";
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

export async function saveDailyAudit(
    userId: string,
    sprintId: string,
    data: {
        date: Date;
        mainGoalId: string;
        energy?: number | null;
        blockerTag?: string | null;
        proof?: string;
        noticed?: string;
        note?: string;
        promiseCompletions: Record<string, boolean>;
        proofOfWork?: ProofOfWork[];
    }
) {
    return await withDatabaseErrorHandling(
        async () => {
            const normalizedDate = normalizeDate(data.date);

            return await db.transaction(async (tx) => {
                // 1. Upsert Daily Log
                const existing = await tx.query.dailyLog.findFirst({
                    where: and(
                        eq(dailyLog.userId, userId),
                        eq(dailyLog.date, normalizedDate)
                    ),
                });

                let dailyLogId: string;

                if (existing) {
                    dailyLogId = existing.id;
                    await tx.update(dailyLog).set({
                        mainGoalId: data.mainGoalId,
                        energy: data.energy ?? null,
                        blockerTag: data.blockerTag ?? null,
                        proof: data.proof || null,
                        noticed: data.noticed || null,
                        note: data.note || null,
                        proofOfWork: data.proofOfWork,
                        updatedAt: new Date(),
                    }).where(eq(dailyLog.id, dailyLogId));
                } else {
                    const [newLog] = await tx.insert(dailyLog).values({
                        id: randomUUID(),
                        userId,
                        sprintId,
                        date: normalizedDate,
                        mainGoalId: data.mainGoalId,
                        energy: data.energy ?? null,
                        blockerTag: data.blockerTag ?? null,
                        proof: data.proof || null,
                        noticed: data.noticed || null,
                        note: data.note || null,
                        proofOfWork: data.proofOfWork,
                    }).returning();

                    if (!newLog) throw new Error("Failed to create daily log");
                    dailyLogId = newLog.id;
                }

                // 2. Upsert Promise Logs
                const promiseIds = Object.keys(data.promiseCompletions);

                if (promiseIds.length > 0) {
                    // We can use a batch insert or sequential. 
                    // For neon-http transactions, both are combined into one HTTP request.
                    // Let's use batching for better performance if possible, 
                    // but onConflictDoUpdate needs to handle it.

                    for (const pid of promiseIds) {
                        await tx.insert(promiseLog).values({
                            id: randomUUID(),
                            userId,
                            promiseId: pid,
                            date: normalizedDate,
                            dailyLogId: dailyLogId,
                            completed: data.promiseCompletions[pid],
                        }).onConflictDoUpdate({
                            target: [promiseLog.promiseId, promiseLog.date],
                            set: {
                                completed: data.promiseCompletions[pid],
                                dailyLogId: dailyLogId,
                            }
                        });
                    }
                }

                return dailyLogId;
            });
        },
        "Failed to save daily audit"
    );
}

/**
 * Marks one promise as kept or not kept on a day, without the rest of the log.
 * A kept promise makes it a logged day, so every screen counts it. Taking the last mark
 * back removes the day again, unless something was written about it.
 */
export async function markPromise(
    userId: string,
    data: { promiseId: string; sprintId: string; sprintGoalId: string; date: Date; kept: boolean }
) {
    return await withDatabaseErrorHandling(
        async () => {
            const date = normalizeDate(data.date);
            const thisDay = and(eq(dailyLog.userId, userId), eq(dailyLog.date, date));

            await db.transaction(async (tx) => {
                let log = await tx.query.dailyLog.findFirst({ where: thisDay });
                if (!log && !data.kept) return;
                if (!log) {
                    // Two quick taps can both get here: the second one finds the day of the first
                    await tx.insert(dailyLog).values({
                        id: randomUUID(), userId, sprintId: data.sprintId, date, mainGoalId: data.sprintGoalId,
                    }).onConflictDoNothing();
                    log = await tx.query.dailyLog.findFirst({ where: thisDay });
                }
                if (!log) throw new Error("Failed to create daily log");

                if (data.kept) {
                    await tx.insert(promiseLog).values({
                        id: randomUUID(), userId, promiseId: data.promiseId, date, dailyLogId: log.id, completed: true,
                    }).onConflictDoUpdate({
                        target: [promiseLog.promiseId, promiseLog.date],
                        set: { completed: true, dailyLogId: log.id },
                    });
                    return;
                }

                await tx.delete(promiseLog).where(and(eq(promiseLog.promiseId, data.promiseId), eq(promiseLog.date, date)));
                const written = log.proof || log.noticed || log.note || log.win || log.drain || log.blockerTag
                    || log.energy !== null || log.proofOfWork || log.priorities;
                const left = await tx.query.promiseLog.findFirst({ where: eq(promiseLog.dailyLogId, log.id) });
                if (!written && !left) await tx.delete(dailyLog).where(eq(dailyLog.id, log.id));
            });
        },
        "Failed to mark the promise"
    );
}
