import type { Metadata } from "next";
import { DaysOffSettings } from "@/components/account/days-off-settings";
import { SettingsPage } from "@/components/account/settings-page";
import { getSettings } from "@/data-access/settings";
import { getRequiredSession } from "@/lib/auth/server";
import { getUserNow } from "@/lib/user-time-zone";
import { localKey } from "@/use-cases/promise-days";

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: "Vacations" };

export default async function VacationsPage() {
    const session = await getRequiredSession();
    const [settings, now] = await Promise.all([getSettings(session.user.id), getUserNow(session.user.id)]);
    return (
        <SettingsPage title="Vacations">
            <DaysOffSettings initial={settings.daysOff} today={localKey(now)} />
        </SettingsPage>
    );
}
