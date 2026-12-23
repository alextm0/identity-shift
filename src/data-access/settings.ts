import { eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { withDatabaseErrorHandling } from "@/lib/data-access/base";
import { readSettings, type DayRange, type UserSettings } from "@/lib/user-settings";
import type { DaysOffChange } from "@/use-cases/days-off";

async function storedSettings(userId: string): Promise<UserSettings> {
    const [row] = await db.select({ settings: users.settings }).from(users).where(eq(users.id, userId)).limit(1);
    return readSettings(row?.settings);
}

const cachedSettings = unstable_cache(storedSettings, ['user-settings'], { tags: ['settings'], revalidate: 60 });

/** Read again after the cache: it outlives a release, and then holds settings from before a new one existed. */
export const getSettings = async (userId: string): Promise<UserSettings> => readSettings(await cachedSettings(userId));

export async function changeSettings(userId: string, change: Partial<Omit<UserSettings, 'daysOff'>>): Promise<UserSettings> {
    return await withDatabaseErrorHandling(
        async () => await db.transaction(async (tx) => {
            // Locked, so two switches flipped quickly do not undo each other
            const [row] = await tx.select({ settings: users.settings }).from(users).where(eq(users.id, userId)).for("update");
            const settings = { ...readSettings(row?.settings), ...change };
            await tx.update(users).set({ settings }).where(eq(users.id, userId));
            return settings;
        }),
        "Failed to save settings"
    );
}

/** Changes the days off by the rule that is given. When it says no, nothing is saved. */
export async function changeDaysOff(userId: string, rule: (daysOff: DayRange[]) => DaysOffChange): Promise<DaysOffChange> {
    return await withDatabaseErrorHandling(
        async () => await db.transaction(async (tx) => {
            const [row] = await tx.select({ settings: users.settings }).from(users).where(eq(users.id, userId)).for("update");
            const settings = readSettings(row?.settings);
            const change = rule(settings.daysOff);
            if ('daysOff' in change) {
                await tx.update(users).set({ settings: { ...settings, daysOff: change.daysOff } }).where(eq(users.id, userId));
            }
            return change;
        }),
        "Failed to save the days off"
    );
}
