import { getRequiredSession } from "@/lib/auth/server";
import { getSprints } from "@/data-access/sprints";
import { getDailyLogsBetween } from "@/data-access/daily-logs";
import { getMonthlyReviews } from "@/data-access/reviews";
import { getPromiseLogsForDateRange } from "@/data-access/promises";
import { addDays, eachMonthOfInterval, startOfMonth, endOfMonth, format, parse, isValid } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { sprintsInMonth } from "@/use-cases/monthly-summary";
import { localDay } from "@/use-cases/promise-days";
import { toMonthlyReviewWithTypedFields } from "@/lib/type-helpers";

import { getUserNow } from "@/lib/user-time-zone";

export async function getMonthlyData(selectedMonth?: string) {
    const session = await getRequiredSession();
    const userId = session.user.id;

    // Use selected month or default to current month
    const now = await getUserNow(userId);
    let targetDate = now;
    if (selectedMonth) {
        const parsedDate = parse(selectedMonth, "yyyy-MM", new Date());
        if (isValid(parsedDate)) {
            targetDate = parsedDate;
        }
    }

    const monthStart = startOfMonth(targetDate);
    const monthEnd = endOfMonth(targetDate);
    const monthStr = format(targetDate, "yyyy-MM");

    // A day more on both sides: older days are stored on the evening before. The summary takes only its own
    const [from, to] = [addDays(monthStart, -1), addDays(monthEnd, 1)];
    // When one of these cannot be read, the page says so. Numbers without it would be wrong, and would be saved.
    const [sprints, monthlyLogs, allReviews, promiseLogs] = await Promise.all([
        getSprints(userId),
        getDailyLogsBetween(userId, from, to),
        getMonthlyReviews(userId),
        getPromiseLogsForDateRange(userId, from, to)
    ]);

    // Find the review for the selected month
    const selectedReview = allReviews.find(r => r.month === monthStr);
    const latestReview = selectedReview ? toMonthlyReviewWithTypedFields(selectedReview) : null;

    // The running month, each month in which an experiment ran, and each one that was reviewed
    const today = format(now, "yyyy-MM-dd");
    const months = new Set([
        today.slice(0, 7),
        ...sprints.filter((s) => dayKey(s.startDate) <= today).flatMap((s) => {
            const last = dayKey(s.endDate);
            return eachMonthOfInterval({ start: localDay(s.startDate), end: last < today ? localDay(s.endDate) : now }).map((month) => format(month, "yyyy-MM"));
        }),
        ...allReviews.map((review) => review.month),
    ]);

    return {
        hasSprints: sprints.length > 0,
        sprints: sprintsInMonth(sprints.filter((s) => dayKey(s.startDate) <= today), format(monthStart, "yyyy-MM-dd"), format(monthEnd, "yyyy-MM-dd")),
        months: [...months].sort().reverse(),
        rated: allReviews.map((review) => review.month),
        monthlyLogs,
        promiseLogs,
        latestReview,
        monthStr
    };
}

