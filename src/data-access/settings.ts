import { eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { withDatabaseErrorHandling } from "@/lib/data-access/base";
import { readSettings, type UserSettings } from "@/lib/user-settings";

async function storedSettings(userId: string): Promise<UserSettings> {
    const [row] = await db.select({ settings: users.settings }).from(users).where(eq(users.id, userId)).limit(1);
    return readSettings(row?.settings);
}

export const getSettings = unstable_cache(storedSettings, ['user-settings'], { tags: ['settings'], revalidate: 60 });

export async function changeSettings(userId: string, change: Partial<UserSettings>): Promise<UserSettings> {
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
