import { db } from "@/lib/db";
import { dailyLog, promiseLog, promiseAmount, users } from "@/lib/db/schema";
import { eq, and, asc, desc, gte, inArray, lt, lte } from "drizzle-orm";
import { DailyLog, DailyLogWithRelations } from "@/lib/types";
import { MAX_AMOUNT, type PromiseMarkValue } from "@/lib/validators";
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
                const day = await tx.query.dailyLog.findFirst({ where: createOwnershipAndIdCondition(dailyLog.id, id, dailyLog.userId, userId) });
                if (day) await tx.delete(promiseAmount).where(and(eq(promiseAmount.userId, userId), eq(promiseAmount.date, day.date)));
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

async function setAmount(tx: Tx, userId: string, promiseId: string, date: Date, amount: number) {
    await tx.insert(promiseAmount).values({ id: randomUUID(), userId, promiseId, date, amount }).onConflictDoUpdate({
        target: [promiseAmount.promiseId, promiseAmount.date],
        set: { amount },
    });
}

/**
 * The amount of a counted promise follows a tick or an untick in the day form, before the mark is changed.
 * Ticked is all of it. Unticked takes a full amount away, and leaves a partial one as it is.
 */
async function matchAmount(tx: Tx, userId: string, promiseId: string, date: Date, completed: boolean, target: number) {
    const its = <T extends typeof promiseLog | typeof promiseAmount>(table: T) =>
        and(eq(table.userId, userId), eq(table.promiseId, promiseId), eq(table.date, date));
    const was = (await tx.query.promiseLog.findFirst({ where: its(promiseLog) }))?.completed ?? false;
    if (was === completed) return;
    const saved = (await tx.query.promiseAmount.findFirst({ where: its(promiseAmount) }))?.amount;
    if (completed) await setAmount(tx, userId, promiseId, date, Math.max(saved ?? 0, target));
    else if ((saved ?? 0) >= target) await tx.delete(promiseAmount).where(its(promiseAmount));
}

async function setMark(tx: Tx, userId: string, promiseId: string, day: Pick<DailyLog, "id" | "date">, completed: boolean) {
    await tx.insert(promiseLog).values({
        id: randomUUID(), userId, promiseId, date: day.date, dailyLogId: day.id, completed,
    }).onConflictDoUpdate({
        target: [promiseLog.promiseId, promiseLog.date],
        set: { completed, dailyLogId: day.id },
    });
}

/**
 * Says of things to avoid that they did not happen, where nothing is marked yet. `others` are the ids of the same promise
 * in another experiment of that day: when one of those says that it happened, it was not clean.
 */
async function markClean(tx: Tx, userId: string, day: Pick<DailyLog, "id" | "date">, clean: string[], others: Record<string, string[]> = {}) {
    const asked = clean.flatMap((id) => others[id] ?? []);
    const happened = new Set(asked.length === 0 ? [] : (await tx.query.promiseLog.findMany({
        where: and(eq(promiseLog.userId, userId), eq(promiseLog.date, day.date), eq(promiseLog.completed, false), inArray(promiseLog.promiseId, asked)),
        columns: { promiseId: true },
    })).map((mark) => mark.promiseId));
    const promiseIds = clean.filter((id) => !(others[id] ?? []).some((other) => happened.has(other)));
    if (promiseIds.length === 0) return;
    await tx.insert(promiseLog).values(promiseIds.map((promiseId) => ({
        id: randomUUID(), userId, promiseId, date: day.date, dailyLogId: day.id, completed: true,
    }))).onConflictDoNothing();
}

/** The whole form of one day. A field that is left out stays as it is, so a page that is out of date erases nothing. */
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
        /** Avoided as far as anyone says: a mark that is there already stays. */
        clean?: string[];
        others?: Record<string, string[]>;
    },
    /** The daily target of each counted promise. */
    targets: Record<string, number> = {}
) {
    return await withDatabaseErrorHandling(
        async () => await db.transaction(async (tx) => {
            const day = await ensureDay(tx, userId, normalizeDate(data.date), place);
            await tx.update(dailyLog).set({
                ...(place && { mainGoalId: place.mainGoalId }),
                ...(data.energy !== undefined && { energy: data.energy }),
                ...(data.blockerTag !== undefined && { blockerTag: data.blockerTag }),
                ...(data.win !== undefined && { win: data.win || null }),
                ...(data.proof !== undefined && { proof: data.proof || null }),
                ...(data.noticed !== undefined && { noticed: data.noticed || null }),
                ...(data.note !== undefined && { note: data.note || null }),
                updatedAt: new Date(),
            }).where(eq(dailyLog.id, day.id));

            for (const [promiseId, completed] of Object.entries(data.promiseCompletions)) {
                const target = targets[promiseId];
                if (target) await matchAmount(tx, userId, promiseId, day.date, completed, target);
                await setMark(tx, userId, promiseId, day, completed);
            }
            await markClean(tx, userId, day, data.clean ?? [], data.others);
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
    data: { date: Date; energy?: number | null; win?: string; noticed?: string; proof?: string; blockerTag?: string | null; clean: string[]; others?: Record<string, string[]> }
) {
    return await withDatabaseErrorHandling(
        async () => await db.transaction(async (tx) => {
            const day = await ensureDay(tx, userId, normalizeDate(data.date), place);
            await tx.update(dailyLog)
                .set({
                    ...(data.energy !== undefined && { energy: data.energy }),
                    ...(data.win !== undefined && { win: data.win || null }),
                    ...(data.noticed !== undefined && { noticed: data.noticed || null }),
                    ...(data.proof !== undefined && { proof: data.proof || null }),
                    ...(data.blockerTag !== undefined && { blockerTag: data.blockerTag }),
                    updatedAt: new Date(),
                })
                .where(eq(dailyLog.id, day.id));
            await markClean(tx, userId, day, data.clean, data.others);
            return day.id;
        }),
        "Failed to finish the day"
    );
}

/**
 * One tap on a promise. "none" takes the mark back. With a target, `done` is how much is done in all that
 * day: reaching it keeps the promise, and less than it leaves the day without an answer. `add` is added to what
 * is saved and never takes anything back: the page that sends it may be out of date. Gives the new total.
 * `others` are the ids of the same promise to avoid in another experiment of that day. Where one has an answer, it
 * changes with this one, as on the page of a day: it happened, or it did not.
 */
export async function markPromise(
    userId: string,
    data: {
        promiseId: string; place: NonNullable<DayPlace>; date: Date; mark: PromiseMarkValue; others?: string[];
        amount?: { done: number; target: number } | { add: number; target: number };
    }
): Promise<number | undefined> {
    return await withDatabaseErrorHandling(
        async () => {
            const date = normalizeDate(data.date);
            const its = <T extends typeof promiseLog | typeof promiseAmount>(table: T) =>
                and(eq(table.userId, userId), eq(table.promiseId, data.promiseId), eq(table.date, date));
            const { amount } = data;
            if (amount && "add" in amount) {
                return await db.transaction(async (tx) => {
                    const day = await ensureDay(tx, userId, date, data.place); // locks the person, so two quick ones line up
                    const saved = await tx.query.promiseAmount.findFirst({ where: its(promiseAmount) });
                    const mark = await tx.query.promiseLog.findFirst({ where: its(promiseLog) });
                    // Kept is all of it, also when it was kept without a number
                    const before = Math.max(saved?.amount ?? 0, mark?.completed ? amount.target : 0);
                    const total = Math.min(before + amount.add, MAX_AMOUNT * 10);
                    await setAmount(tx, userId, data.promiseId, date, total);
                    if (total >= amount.target) await setMark(tx, userId, data.promiseId, day, true);
                    return total;
                });
            }
            const takingBack = amount ? amount.done === 0 : data.mark === "none";
            const matchOthers = async (tx: Tx) => {
                if (data.others?.length) await tx.update(promiseLog).set({ completed: data.mark !== "broken" })
                    .where(and(eq(promiseLog.userId, userId), eq(promiseLog.date, date), inArray(promiseLog.promiseId, data.others)));
            };
            await db.transaction(async (tx) => {
                if (!takingBack) {
                    const day = await ensureDay(tx, userId, date, data.place);
                    if (!amount) {
                        await setMark(tx, userId, data.promiseId, day, data.mark === "kept");
                        await matchOthers(tx);
                        return;
                    }
                    await setAmount(tx, userId, data.promiseId, date, amount.done);
                    if (amount.done >= amount.target) await setMark(tx, userId, data.promiseId, day, true);
                    else await tx.delete(promiseLog).where(its(promiseLog));
                    return;
                }

                // The same lock as ensureDay, so a day that is being finished is not deleted under it
                await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
                await tx.delete(promiseLog).where(its(promiseLog));
                await tx.delete(promiseAmount).where(its(promiseAmount));
                await matchOthers(tx);
                const log = await tx.query.dailyLog.findFirst({ where: and(eq(dailyLog.userId, userId), eq(dailyLog.date, date)) });
                if (log) await removeIfEmpty(tx, userId, log);
            });
            return amount?.done;
        },
        "Failed to mark the promise"
    );
}

/** A day that holds nothing any more is as if it was never there: it is unknown, not logged. */
export async function removeIfEmpty(tx: Tx, userId: string, log: typeof dailyLog.$inferSelect) {
    const written = log.proof || log.noticed || log.note || log.win || log.drain || log.blockerTag
        || log.energy !== null || log.proofOfWork || log.priorities
        // Columns only older versions filled
        || [log.sleepHours, log.mainFocusCompleted, log.morningGapMin, log.distractionMin].some((value) => value != null);
    const left = await tx.query.promiseLog.findFirst({ where: eq(promiseLog.dailyLogId, log.id) })
        ?? await tx.query.promiseAmount.findFirst({ where: and(eq(promiseAmount.userId, userId), eq(promiseAmount.date, log.date)) });
    if (!written && !left) await tx.delete(dailyLog).where(eq(dailyLog.id, log.id));
}
