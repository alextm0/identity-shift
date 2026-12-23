import { randomUUID } from "crypto";
import { and, asc, count, eq, gte, max, min, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { feeling, habitDay } from "@/lib/db/schema";
import { withDatabaseErrorHandling } from "@/lib/data-access/base";
import type { Feeling, HabitDay } from "@/lib/types";
import type { FeelingRow, HabitRow, ImportSource } from "@/lib/validators/import";
import { GRIT } from "@/use-cases/import/grit";
import { HOW_WE_FEEL } from "@/use-cases/import/how-we-feel";

const FIRST_DAY = "0000-00-00";

/** Check-ins from a day (YYYY-MM-DD) on, oldest first. */
export const getFeelings = unstable_cache(
    async (userId: string, from: string = FIRST_DAY): Promise<Feeling[]> => await withDatabaseErrorHandling(
        async () => await db.select().from(feeling)
            .where(and(eq(feeling.userId, userId), gte(feeling.day, from)))
            .orderBy(asc(feeling.at)),
        "Failed to fetch feelings"
    ),
    ['feelings'],
    { tags: ['imports'], revalidate: 60 }
);

/** Days marked in another habit app, from a day (YYYY-MM-DD) on, oldest first. */
export const getHabitDays = unstable_cache(
    async (userId: string, from: string = FIRST_DAY): Promise<HabitDay[]> => await withDatabaseErrorHandling(
        async () => await db.select().from(habitDay)
            .where(and(eq(habitDay.userId, userId), gte(habitDay.day, from)))
            .orderBy(asc(habitDay.day), asc(habitDay.habit)),
        "Failed to fetch habit days"
    ),
    ['habit-days'],
    { tags: ['imports'], revalidate: 60 }
);

/** A row that is already there takes over what the newer file says. Text that was brought in before is never lost. */
const newer = (column: string) => sql.raw(`excluded."${column}"`);
const noteIfAny = (table: string) => sql.raw(`coalesce(excluded."note", "${table}"."note")`);

export async function saveFeelings(userId: string, rows: FeelingRow[]) {
    await withDatabaseErrorHandling(
        async () => await db.insert(feeling)
            .values(rows.map((row) => ({
                ...row, id: randomUUID(), userId, source: HOW_WE_FEEL, steps: row.steps === null ? null : Math.round(row.steps),
            })))
            .onConflictDoUpdate({
                target: [feeling.userId, feeling.source, feeling.externalId],
                set: {
                    day: newer("day"), feelings: newer("feelings"), people: newer("people"), places: newer("places"), events: newer("events"),
                    sleepHours: newer("sleepHours"), exerciseMin: newer("exerciseMin"), meditationMin: newer("meditationMin"),
                    steps: newer("steps"), note: noteIfAny("feeling"),
                },
            }),
        "Failed to save the check-ins"
    );
}

export async function saveHabitDays(userId: string, rows: HabitRow[]) {
    await withDatabaseErrorHandling(
        async () => await db.insert(habitDay)
            .values(rows.map((row) => ({ ...row, id: randomUUID(), userId, source: GRIT })))
            .onConflictDoUpdate({
                target: [habitDay.userId, habitDay.source, habitDay.externalId],
                set: {
                    habit: newer("habit"), kind: newer("kind"), state: newer("state"), amount: newer("amount"),
                    goal: newer("goal"), unit: newer("unit"), note: noteIfAny("habitDay"),
                },
            }),
        "Failed to save the habit days"
    );
}

export interface ImportSummary {
    count: number;
    /** YYYY-MM-DD */
    from: string;
    to: string;
}

/** How much each app has brought in. Null when nothing. */
export async function getImportSummary(userId: string): Promise<Record<ImportSource, ImportSummary | null>> {
    return await withDatabaseErrorHandling(
        async () => {
            const read = async (table: typeof feeling | typeof habitDay): Promise<ImportSummary | null> => {
                const [row] = await db.select({ count: count(), from: min(table.day), to: max(table.day) })
                    .from(table).where(eq(table.userId, userId));
                return row?.from && row.to ? { count: row.count, from: row.from, to: row.to } : null;
            };
            const [feelings, habits] = await Promise.all([read(feeling), read(habitDay)]);
            return { [HOW_WE_FEEL]: feelings, [GRIT]: habits };
        },
        "Failed to look at the imports"
    );
}

/** Everything one app brought in. What was written here stays. */
export async function removeImport(userId: string, source: ImportSource) {
    await withDatabaseErrorHandling(
        async () => {
            if (source === GRIT) await db.delete(habitDay).where(and(eq(habitDay.userId, userId), eq(habitDay.source, source)));
            else await db.delete(feeling).where(and(eq(feeling.userId, userId), eq(feeling.source, source)));
        },
        "Failed to remove the import"
    );
}
