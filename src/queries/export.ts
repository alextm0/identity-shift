import { eq } from "drizzle-orm";
import { format } from "date-fns";
import { db } from "@/lib/db";
import { planning, promiseLog } from "@/lib/db/schema";
import { getRequiredSession } from "@/lib/auth/server";
import { getSprints } from "@/data-access/sprints";
import { getFeelings, getHabitDays } from "@/data-access/imports";
import { getAmounts } from "@/data-access/amounts";
import { getAllPromiseNotes } from "@/data-access/notes";
import { getDailyLogs } from "@/data-access/daily-logs";
import { getWeeklyReviews, getMonthlyReviews } from "@/data-access/reviews";
import { getYearlyReviews } from "@/data-access/yearly-reviews";
import { stableDay } from "@/lib/date-utils";
import { getUserNow } from "@/lib/user-time-zone";
import { toMonthlyReviewWithTypedFields, toPlanningWithTypedFields, toYearlyReviewWithTypedFields } from "@/lib/type-helpers";
import type { AiExportData } from "@/use-cases/ai-export";

/** Everything the signed-in person has recorded. */
export async function getFullRecord(): Promise<AiExportData> {
    const { user } = await getRequiredSession();
    const [now, experiments, dailyLogs, promiseLogs, weeklyReviews, monthlyReviews, plans, yearlyReviews, feelings, habitDays, amounts, notes] = await Promise.all([
        getUserNow(user.id),
        getSprints(user.id),
        getDailyLogs(user.id, 10000),
        db.select().from(promiseLog).where(eq(promiseLog.userId, user.id)),
        getWeeklyReviews(user.id),
        getMonthlyReviews(user.id),
        db.select().from(planning).where(eq(planning.userId, user.id)),
        getYearlyReviews(user.id),
        getFeelings(user.id),
        getHabitDays(user.id),
        getAmounts(user.id),
        getAllPromiseNotes(user.id),
    ]);

    return {
        today: format(now, "yyyy-MM-dd"),
        experiments,
        dailyLogs,
        promiseLogs: promiseLogs.map((l) => ({ ...l, date: stableDay(l.date) })),
        weeklyReviews,
        // Newest first, so the last saved one stays where an older version saved a month twice
        monthlyReviews: monthlyReviews
            .filter((r, i, all) => all.findIndex((other) => other.month === r.month) === i)
            .map(toMonthlyReviewWithTypedFields),
        plans: plans.map(toPlanningWithTypedFields),
        yearlyReviews: yearlyReviews.map(toYearlyReviewWithTypedFields),
        feelings,
        habitDays,
        amounts,
        notes: notes.map((n) => ({ ...n, date: stableDay(n.date) })),
    };
}
