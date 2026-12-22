import { subYears } from "date-fns";
import { getRequiredSession } from "@/lib/auth/server";
import { getDailyLogsBetween } from "@/data-access/daily-logs";
import { getPromiseLogsForDateRange } from "@/data-access/promises";
import { getSprints } from "@/data-access/sprints";
import { appNow, toStoredDay } from "@/lib/date-utils";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { buildStatistics } from "@/use-cases/statistics";

export async function getStatistics() {
    const { user } = await getRequiredSession();
    const today = appNow(await getUserTimeZone());
    const to = new Date(toStoredDay(today).getTime() + 9 * 60 * 60 * 1000); // up to 19:00 UTC, before the next day's midnight in the east
    const from = subYears(to, 1);

    const [sprints, logs, marks] = await Promise.all([
        getSprints(user.id),
        getDailyLogsBetween(user.id, from, to),
        getPromiseLogsForDateRange(user.id, from, to),
    ]);
    return buildStatistics({ today, sprints, logs, marks });
}
