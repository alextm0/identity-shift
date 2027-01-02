import type { SettingsData } from "@/components/account/settings-stack";
import { getSettings } from "@/data-access/settings";
import { getSession } from "@/lib/auth/server";
import { isAdminEmail } from "@/lib/auth/signup-gate";
import { supportIdFor } from "@/lib/feedback/support-id";
import { getUserNow } from "@/lib/user-time-zone";
import { localKey } from "@/use-cases/promise-days";

/** Everything the pages of Settings show, asked for once. Null without a session. */
export async function getSettingsScreens(): Promise<SettingsData | null> {
    const session = await getSession();
    if (!session) return null;
    const [settings, now] = await Promise.all([getSettings(session.user.id), getUserNow(session.user.id)]);
    return {
        settings,
        today: localKey(now),
        name: session.user.name,
        email: session.user.email,
        sessionId: session.id,
        supportId: supportIdFor(session.user.id),
        isAdmin: isAdminEmail(session.user.email),
    };
}
