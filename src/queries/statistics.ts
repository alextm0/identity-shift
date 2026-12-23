import { addDays, format, subYears } from "date-fns";
import { getRequiredSession } from "@/lib/auth/server";
import { getDailyLogsBetween } from "@/data-access/daily-logs";
import { getFeelings } from "@/data-access/imports";
import { getPromiseLogsForDateRange } from "@/data-access/promises";
import { getSprints } from "@/data-access/sprints";
import { toStoredDay } from "@/lib/date-utils";
import { getUserNow } from "@/lib/user-time-zone";
import { buildFeelingStatistics } from "@/use-cases/feeling-statistics";
import { RECENT_DAYS } from "@/use-cases/promise-days";
import { buildStatistics } from "@/use-cases/statistics";

export async function getStatistics() {
    const { user } = await getRequiredSession();
    const today = await getUserNow(user.id);
    const to = new Date(toStoredDay(today).getTime() + 9 * 60 * 60 * 1000); // up to 19:00 UTC, before the next day's midnight in the east
    const from = subYears(to, 1);

    const dayBefore = (days: number) => format(addDays(today, 1 - days), "yyyy-MM-dd");
    const [sprints, logs, marks, feelings] = await Promise.all([
        getSprints(user.id),
        getDailyLogsBetween(user.id, from, to),
        getPromiseLogsForDateRange(user.id, from, to),
        getFeelings(user.id, dayBefore(2 * RECENT_DAYS)),
    ]);
    return {
        ...buildStatistics({ today, sprints, logs, marks }),
        feelings: buildFeelingStatistics(feelings, dayBefore(RECENT_DAYS), dayBefore(1), dayBefore(2 * RECENT_DAYS)),
    };
}
