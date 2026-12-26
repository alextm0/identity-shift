import type { Metadata } from "next";
import { SettingsPage } from "@/components/account/settings-page";
import { TodaySettings } from "@/components/account/today-settings";
import { getSettings } from "@/data-access/settings";
import { getRequiredSession } from "@/lib/auth/server";

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: "Today settings" };

export default async function TodaySettingsPage() {
    const session = await getRequiredSession();
    return (
        <SettingsPage title="Today">
            <TodaySettings initial={await getSettings(session.user.id)} />
        </SettingsPage>
    );
}
