import type { Metadata } from "next";
import { SettingsPage } from "@/components/account/settings-page";
import { AppearanceSettings } from "@/components/theme/appearance-settings";
import { getRequiredSession } from "@/lib/auth/server";

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: "Appearance" };

export default async function AppearancePage() {
    await getRequiredSession();
    return (
        <SettingsPage title="Appearance">
            <AppearanceSettings />
        </SettingsPage>
    );
}
