import { SettingsStack } from "@/components/account/settings-stack";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getSettingsScreens } from "@/queries/settings";

export const dynamic = 'force-dynamic';

/** Not awaited: the menu is on screen at once, and the data follows. */
export default function SettingsLayout() {
    return (
        <DashboardShell>
            <SettingsStack data={getSettingsScreens()} />
        </DashboardShell>
    );
}
