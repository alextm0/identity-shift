import { LookProvider } from "@/components/look/look-provider";
import { getSettings } from "@/data-access/settings";
import { getSession } from "@/lib/auth/server";
import { DEFAULT_SETTINGS } from "@/lib/user-settings";
import { SettingsStack } from "@/components/account/settings-stack";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getSettingsScreens } from "@/queries/settings";

export const dynamic = 'force-dynamic';

/** Not awaited: the menu is on screen at once, and the data follows. */
export default async function SettingsLayout() {
    const session = await getSession();
    const { look } = session ? await getSettings(session.user.id) : DEFAULT_SETTINGS;
    return (
        <LookProvider initial={look}>
            <DashboardShell>
                <SettingsStack data={getSettingsScreens()} />
            </DashboardShell>
        </LookProvider>
    );
}
