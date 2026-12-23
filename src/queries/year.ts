import { subYears } from "date-fns";
import { getRequiredSession } from "@/lib/auth/server";
import { getDailyLogsBetween } from "@/data-access/daily-logs";
import { getPlanningByUserIdAndYear, getPlanYears } from "@/data-access/planning";
import { getPromiseLogsForDateRange } from "@/data-access/promises";
import { getSprints } from "@/data-access/sprints";
import { getYearlyReviews } from "@/data-access/yearly-reviews";
import { dayKey, toStoredDay, getCurrentReviewAndPlanningYears } from "@/lib/date-utils";
import { getUserNow } from "@/lib/user-time-zone";
import { parseWheelRatings } from "@/lib/type-helpers";
import { buildYearRecord, goalChoices, yearGoals } from "@/use-cases/year";

/** Plans whose goals an experiment can serve now: the coming year's in December, and this year's. */
export async function getGoalChoices(userId: string, now: Date) {
    const { planningYear } = getCurrentReviewAndPlanningYears(now);
    const years = [...new Set([planningYear, now.getFullYear()])];
    return goalChoices(await Promise.all(years.map((year) => getPlanningByUserIdAndYear(userId, year))));
}

/** The goals of every plan, to name what an experiment served. A new one can only serve those of getGoalChoices. */
export async function getAllGoals(userId: string) {
    const years = (await getPlanYears(userId)).sort((a, b) => b - a);
    return goalChoices(await Promise.all(years.map((year) => getPlanningByUserIdAndYear(userId, year))));
}

export async function getMyAllGoals() {
    const { user } = await getRequiredSession();
    return getAllGoals(user.id);
}

export async function getMyGoalChoices() {
    const { user } = await getRequiredSession();
    return getGoalChoices(user.id, await getUserNow(user.id));
}

/** What one year holds: the plan, what was done about it, and the review. */
export async function getYearRecord(userId: string, year: number, now: Date) {
    const from = new Date(Date.UTC(year - 1, 11, 31, 12));
    const to = new Date(Date.UTC(year, 11, 31, 19, 59));
    const [plan, sprints, logs, promiseLogs] = await Promise.all([
        getPlanningByUserIdAndYear(userId, year),
        getSprints(userId),
        getDailyLogsBetween(userId, from, to),
        getPromiseLogsForDateRange(userId, subYears(from, 1), to), // a goal can be worked on before its year
    ]);
    return { plan: plan ?? null, sprints, record: buildYearRecord({ year, today: now, sprints, logs, promiseLogs }) };
}

export async function getYearData(requested?: number) {
    const { user } = await getRequiredSession();
    const now = await getUserNow(user.id);
    const calendarYear = now.getFullYear();
    const { reviewYear, planningYear } = getCurrentReviewAndPlanningYears(now);

    const [planYears, reviews, sprints, choices] = await Promise.all([
        getPlanYears(user.id),
        getYearlyReviews(user.id),
        getSprints(user.id),
        getGoalChoices(user.id, now),
    ]);
    const years = [...new Set([
        reviewYear,
        planningYear,
        calendarYear,
        ...planYears,
        ...reviews.map((r) => r.year),
        ...sprints.map((s) => Number(dayKey(s.startDate).slice(0, 4))),
    ])].filter((y) => y <= planningYear).sort((a, b) => a - b);
    const year = requested && years.includes(requested) ? requested : calendarYear;

    const [{ plan, record }, nextPlan] = await Promise.all([
        getYearRecord(user.id, year, now),
        getPlanningByUserIdAndYear(user.id, planningYear),
    ]);
    const review = reviews.find((r) => r.year === year);
    const turnReview = reviews.find((r) => r.year === reviewYear);

    // Open experiments that serve no goal of any plan
    const known = new Set(choices.map((c) => c.id));
    const unattached = sprints.filter((s) => s.active && !s.goals.some((g) => known.has(g.goalId))).map((s) => ({ name: s.name }));

    const open = sprints.find((s) => s.active);
    const isOver = (s: { endDate: Date }) => dayKey(s.endDate) < dayKey(toStoredDay(now));

    return {
        year,
        years,
        now,
        plan,
        record,
        choices,
        unattached,
        review: review ? { status: review.status, ratings: parseWheelRatings(review) } : null,
        // Closing one year and opening the next: December, and January until it is done
        turn: now.getMonth() === 11 || now.getMonth() === 0
            ? {
                reviewYear,
                planningYear,
                review: turnReview?.status === "completed" ? "done" as const : turnReview ? "started" as const : "open" as const,
                plan: nextPlan?.status === "completed" ? "done" as const : nextPlan ? "started" as const : "open" as const,
                attached: sprints.some((s) => s.active && !isOver(s) && s.goals.some((g) => yearGoals(nextPlan).some((a) => a.id === g.goalId))),
                /** "over" still waits for its decision, and only then can the next one start. */
                experiment: !open ? "none" as const : isOver(open) ? "over" as const : "running" as const,
            }
            : null,
    };
}

export type YearData = Awaited<ReturnType<typeof getYearData>>;
