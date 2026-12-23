import { getRequiredSession } from "@/lib/auth/server";
import { getSprints } from "@/data-access/sprints";
import { getDailyLogs, getWeekLogs } from "@/data-access/daily-logs";
import { getWeeklyReviews } from "@/data-access/reviews";
import { db } from "@/lib/db";
import { promiseLog } from "@/lib/db/schema";
import { eq, and, gte, lte } from "drizzle-orm";
import { startOfWeek, endOfWeek } from "date-fns";
import { normalizeDate } from "@/lib/data-access/base";

import { reviewWeek, weekToReview, changeThisWeek } from "@/use-cases/week-review";
import { dayKey, stableDay } from "@/lib/date-utils";
import { getUserNow } from "@/lib/user-time-zone";
import { localKey } from "@/use-cases/promise-days";

export async function getWeeklyData() {
    const session = await getRequiredSession();
    const userId = session.user.id;

    // Calculate current week boundaries (Monday to Sunday)
    const today = await getUserNow(userId);
    const weekStartDate = startOfWeek(today, { weekStartsOn: 1 });
    const weekEndDate = endOfWeek(today, { weekStartsOn: 1 });
    const weekStart = normalizeDate(weekStartDate);
    const weekEnd = normalizeDate(weekEndDate);

    const results = await Promise.allSettled([
        getSprints(userId),
        getWeeklyReviews(userId),
        getWeekLogs(userId, weekStart),
        db.query.promiseLog.findMany({
            where: and(
                eq(promiseLog.userId, userId),
                gte(promiseLog.date, weekStart),
                lte(promiseLog.date, weekEnd)
            )
        }),
        getDailyLogs(userId, 14)
    ]);

    // Extract results with graceful fallbacks
    const sprints = results[0].status === 'fulfilled' ? results[0].value : [];
    const allReviews = results[1].status === 'fulfilled' ? results[1].value : [];
    const weeklyLogs = results[2].status === 'fulfilled' ? results[2].value : [];
    const recentLogs = results[4].status === 'fulfilled' ? results[4].value : [];
    const promiseLogs = results[3].status === 'fulfilled'
        ? results[3].value.map(l => ({ ...l, date: stableDay(l.date) }))
        : [];

    const week = weekToReview(today, allReviews, recentLogs.map((log) => dayKey(log.date)));

    return {
        sprints,
        // Every experiment of a person carries the same days off
        daysOff: sprints[0]?.daysOff,
        weeklyLogs,
        review: changeThisWeek(allReviews, today)
            ?? allReviews.find((r) => reviewWeek(r.weekEndDate) === week && week <= localKey(today)) ?? null,
        allReviews,
        promiseLogs,
        userId,
        weekEnd: weekEndDate
    };
}

