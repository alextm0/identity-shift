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
import { marksWithin } from "@/use-cases/streaks";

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
    // already belong to the one before. A day more on both sides, for days and marks stored on the evening before.
    const [dailyLogs, pLogs, allSprints] = await Promise.all([
        getDailyLogsBetween(userId, addDays(startDate, -1), addDays(endDate, 1)),
        db.select()
            .from(promiseLog)
            .where(and(
                eq(promiseLog.userId, userId),
                gte(promiseLog.date, addDays(startDate, -1)),
                lte(promiseLog.date, addDays(endDate, 1))
            )),
        getSprints(userId)
    ]);

    const partsOf = (sprints: SprintWithDetails[]) => sprints.flatMap((s) => s.goals.flatMap((g) => g.promises.map((promise) => ({ promise, sprint: s }))));
    const marks = marksWithin(partsOf([sprint]), partsOf(allSprints), pLogs);

    return {
        sprint,
        dailyLogs,
        promiseLogs: marks.map(l => ({ ...l, date: stableDay(l.date) })),
        allSprints,
        userId
    };
}
