import { getRequiredSession } from "@/lib/auth/server";
import { getActiveSprintCached, getSprints } from "@/data-access/sprints";
import { db } from "@/lib/db";
import { promiseLog } from "@/lib/db/schema";
import { getDailyLogsBetween } from "@/data-access/daily-logs";
import { addDays } from "date-fns";
import { eq, and, gte, lte } from "drizzle-orm";
import { normalizeDate } from "@/lib/data-access/base";
import { SprintWithDetails } from "@/lib/types";
import { stableDay } from "@/lib/date-utils";

export async function getSprintMetricsData(sprintId?: string) {
    const session = await getRequiredSession();
    const userId = session.user.id;

    // 1. Get the target sprint
    let sprint: SprintWithDetails | undefined;
    if (sprintId) {
        const allSprints = await getSprints(userId);
        sprint = allSprints.find(s => s.id === sprintId) as SprintWithDetails;
    } else {
        sprint = await getActiveSprintCached(userId) as SprintWithDetails;
    }

    if (!sprint) {
        return {
            sprint: null,
            dailyLogs: [],
            promiseLogs: [],
            allSprints: await getSprints(userId),
            userId
        };
    }

    // 2. Fetch all logs within the sprint timeframe
    const startDate = normalizeDate(new Date(sprint.startDate));
    const endDate = normalizeDate(new Date(sprint.endDate));

    // Days by their date, not by the experiment they were first written under: the first day of one experiment can
    // already belong to the one before. A day more on both sides, for days stored on the evening before.
    const [dailyLogs, pLogs, allSprints] = await Promise.all([
        getDailyLogsBetween(userId, addDays(startDate, -1), addDays(endDate, 1)),
        db.select()
            .from(promiseLog)
            .where(and(
                eq(promiseLog.userId, userId),
                gte(promiseLog.date, startDate),
                lte(promiseLog.date, endDate)
            )),
        getSprints(userId)
    ]);

    // Filter promise logs to only include those belonging to this sprint's promises
    // (This handles cases where dates might overlap between sprints, though rare)
    const sprintPromiseIds = new Set(
        sprint.goals?.flatMap(g => g.promises?.map(p => p.id) || []) || []
    );

    const filteredPromiseLogs = pLogs.filter(log => sprintPromiseIds.has(log.promiseId));

    return {
        sprint,
        dailyLogs,
        promiseLogs: filteredPromiseLogs.map(l => ({ ...l, date: stableDay(l.date) })),
        allSprints,
        userId
    };
}
