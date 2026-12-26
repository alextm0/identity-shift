import { getRequiredSession } from "@/lib/auth/server";
import { getActiveSprintsCached, getSprints } from "@/data-access/sprints";
import { getDailyLogs, getTodayLogForUser } from "@/data-access/daily-logs";
import { getPlanningByUserIdAndYear } from "@/data-access/planning";
import { getWeeklyReviews, getMonthlyReviews } from "@/data-access/reviews";
import { getYearlyReviews } from "@/data-access/yearly-reviews";
import { differenceInDays, startOfWeek, subDays, subHours, startOfYear, endOfYear, startOfQuarter, endOfQuarter, format } from "date-fns";
import { db } from "@/lib/db";
import { promiseAmount, promiseLog } from "@/lib/db/schema";
import { eq, and, gte } from "drizzle-orm";
import { SprintWithDetails } from "@/lib/types";
import { normalizeDate } from "@/lib/data-access/base";
import { unstable_cache } from "next/cache";
import { getCurrentReviewAndPlanningYears, appNow, dayKey } from "@/lib/date-utils";
import { getAllGoals } from "@/queries/year";
import { getSettings } from "@/data-access/settings";
import { promiseLook } from "@/lib/promise-look";
import { getUserTimeZone } from "@/lib/user-time-zone";
import { howOften, isAvoid } from "@/use-cases/commitments";
import { changeThisWeek, isReviewDue } from "@/use-cases/week-review";
import { daysTogether, dayStreak, keptOf, promiseHistory, promiseStreak } from "@/use-cases/streaks";
import { planShare, reviewShare, type YearSteps } from "@/use-cases/year-steps";
import { promiseWeeks, standsToday, stripDays } from "@/use-cases/today";
import { brokenDays, shownWindow, localKey, localWindow } from "@/use-cases/promise-days";

const STRIP_DAYS = 7;
/** As far back as a streak can go. */
const MARK_DAYS = 365;

function calculateSprintMetrics(sprint: SprintWithDetails, now: Date) {
    const startDate = new Date(sprint.startDate);
    const endDate = new Date(sprint.endDate);
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const daysLeft = Math.max(0, differenceInDays(endDate, today));
    const computedDuration = differenceInDays(endDate, startDate) + 1;
    const sprintDuration = computedDuration > 0 ? computedDuration : 1;
    const currentDay = sprintDuration - daysLeft;
    const sprintProgress = sprintDuration > 0 ? Math.min(100, (currentDay / sprintDuration) * 100) : 0;

    return { daysLeft, sprintDuration, currentDay, sprintProgress };
}


/**
 * Get comprehensive dashboard data for the authenticated user.
 * 
 * This function ensures:
 * - User is authenticated (via getRequiredSession)
 * - All data queries include userId filter (enforced in data access layer)
 * - Users can only access their own data
 * 
 * Returns:
 * - Planning data (identity, goals, wheel of life)
 * - Active sprint and recent sprints
 * - Today's daily log
 * - Recent daily logs (last 7 days)
 * - Latest weekly review
 * - Latest monthly review
 */
// _dayKey only varies the cache key so a new day never serves yesterday's numbers.
const fetchDashboardData = async (userId: string, timeZone: string, dayStartsAt: number, _dayKey?: string) => {
    const now = subHours(appNow(timeZone), dayStartsAt);
    const todayKey = format(now, 'yyyy-MM-dd');

    // Create a single promise for active sprints (plural)
    // Using cached version which has 'active-sprint' tag
    const activeSprintsPromise = getActiveSprintsCached(userId);

    // Review year logic based on date utility
    const { reviewYear, planningYear } = getCurrentReviewAndPlanningYears(now);

    // Fetch all dashboard data in parallel for better performance with graceful degradation
    const marksStart = normalizeDate(subDays(now, MARK_DAYS));

    const results = await Promise.allSettled([
        getPlanningByUserIdAndYear(userId, planningYear), // Now cached with 'planning' tag
        activeSprintsPromise,
        getSprints(userId),
        getTodayLogForUser(userId, normalizeDate(now)),
        getDailyLogs(userId, 90), // As far back as the squares on a card go
        getWeeklyReviews(userId),
        getMonthlyReviews(userId).then(reviews => reviews.slice(0, 1)), // Latest monthly review
        getYearlyReviews(userId),
        db.query.promiseLog.findMany({
            where: and(
                eq(promiseLog.userId, userId),
                gte(promiseLog.date, marksStart)
            )
        }),
        getAllGoals(userId),
        db.query.promiseAmount.findMany({
            where: and(eq(promiseAmount.userId, userId), eq(promiseAmount.date, normalizeDate(now)))
        })
    ]);

    // Extract results with graceful fallbacks
    const planning = results[0].status === 'fulfilled' ? results[0].value : null;
    const rawActiveSprints = results[1].status === 'fulfilled' ? results[1].value : [];
    const rawRecentSprints = results[2].status === 'fulfilled' ? results[2].value : [];
    const todayLog = results[3].status === 'fulfilled' ? results[3].value : undefined;
    const recentLogs = results[4].status === 'fulfilled' ? results[4].value : [];
    const weeklyReviews = results[5].status === 'fulfilled' ? results[5].value : [];
    const monthlyReviews = results[6].status === 'fulfilled' ? results[6].value : [];
    const yearlyReview = results[7].status === 'fulfilled' ? results[7].value.find((r) => r.year === reviewYear) : undefined;
    const recentPromiseLogs = results[8].status === 'fulfilled' ? results[8].value : [];
    const amounts = new Map((results[10].status === 'fulfilled' ? results[10].value : []).map((a) => [a.promiseId, a.amount]));

    const activeSprints = rawActiveSprints;

    // Filter active sprints into running (started) vs upcoming

    const runningSprints = activeSprints.filter(s => {
        return dayKey(s.startDate) <= todayKey;
    });

    const upcomingSprints = activeSprints.filter(s => {
        return dayKey(s.startDate) > todayKey;
    });

    const activeSprint = runningSprints.length > 0 ? runningSprints[0] : null; // Primary active sprint for backward compat
    const recentSprints = rawRecentSprints.slice(0, 3);

    // Calculate sprint metrics for all active sprints (running AND upcoming)
    const activeSprintsWithMetrics = activeSprints.map(sprint => {
        const metrics = calculateSprintMetrics(sprint as SprintWithDetails, now);
        return {
            ...sprint,
            ...metrics,
            isUpcoming: upcomingSprints.some(u => u.id === sprint.id)
        };
    });

    // Fallback variables for backward compatibility (using primary sprint)
    const primarySprintMetrics = activeSprintsWithMetrics.length > 0 ? activeSprintsWithMetrics[0] : null;
    const daysLeft = primarySprintMetrics?.daysLeft ?? null;
    const sprintDuration = primarySprintMetrics?.sprintDuration ?? 30;
    const currentDay = primarySprintMetrics?.currentDay ?? 0;
    const sprintProgress = primarySprintMetrics?.sprintProgress ?? 0;

    // Determine today status
    const todayStatus: 'pending' | 'completed' = todayLog ? 'completed' : 'pending';

    // Everything that was ever promised. The running ones stand in when that list could not be read.
    const parts = (rawRecentSprints.length > 0 ? rawRecentSprints : activeSprints)
        .flatMap(sprint => sprint.goals.flatMap(goal => goal.promises.map(promise => ({ promise, sprint }))));
    const consistencyData = stripDays(STRIP_DAYS, recentLogs, recentPromiseLogs, now, parts);

    // The yearly goals the running experiment serves, with what was said about them
    const choices = results[9].status === 'fulfilled' ? results[9].value : [];
    const servedIds = new Set(runningSprints.flatMap(s => s.goals.map(g => g.goalId)));
    const servedGoals = choices.filter(c => servedIds.has(c.id));

    const keptOn = keptOf(parts, recentPromiseLogs);
    const shownIds = new Set(runningSprints.flatMap((s) => s.goals.flatMap((g) => g.promises.filter((p) => !p.archivedOn).map((p) => p.id))));
    const brokenOn = brokenDays(recentPromiseLogs);
    const logged = new Set(recentLogs.map((log) => dayKey(log.date)));

    // Calculate progress for each promise (the new Focus Priorities) - Aggregate from ONLY RUNNING sprints
    const prioritiesWithProgress = runningSprints.flatMap(sprint =>
        (sprint.goals || []).flatMap((goal) =>
            goal.promises?.map((p) => ({
                ...p,
                yearGoal: servedGoals.find((g) => g.id === goal.goalId)?.text,
                sprint
            })) || []
        ).map((p, index) => ({ ...p, look: promiseLook(p, index) }))
    ).filter((promise) => !promise.archivedOn && dayKey(promise.sprint.endDate) >= todayKey) // Once an experiment is over, nothing can be marked for it
    .map((promise) => { // After the looks, so that the others keep their colours
        const { sprint } = promise;
        const { parts: same, week, earlier, owedToday, dueToday, lastKept } = standsToday({ promise, sprint }, parts, recentPromiseLogs, shownIds, now);
        const { from, count } = shownWindow(sprint, now);
        const known = { logged, broken: brokenOn };

        return {
            key: promise.id,
            label: promise.text,
            kind: isAvoid(promise) ? 'avoid' as const : 'do' as const,
            cue: promise.cue,
            target: promise.target,
            unit: promise.unit,
            group: promise.groupName,
            amountToday: amounts.get(promise.id) ?? 0,
            look: promise.look,
            yearGoal: promise.yearGoal,
            type: promise.type,
            unitsThisWeek: week.kept,
            weeklyTarget: week.target,
            progress: week.progress,
            isComplete: week.target > 0 && week.kept >= week.target,
            howOften: howOften(promise),
            days: daysTogether(same, keptOn, from, count, now, known),
            history: promiseHistory(same, sprint, keptOn, now, known),
            since: localKey(localWindow(sprint).startDate),
            week: daysTogether(same, keptOn, startOfWeek(now, { weekStartsOn: 1 }), 7, now, known),
            weeks: promiseWeeks(same, sprint, keptOn, now),
            streak: promiseStreak(promise, parts, keptOn, now),
            keptToday: keptOn.get(promise.id)?.has(todayKey) ?? false,
            brokenToday: isAvoid(promise) && (brokenOn.get(promise.id)?.has(todayKey) ?? false),
            earlier,
            owedToday,
            dueToday,
            lastKept,
            sprintName: sprint.name,
            sprintId: sprint.id,
        };
    });

    // December, and January until both are done. A list that could not be read must not look like a year without a review
    const turns = (now.getMonth() === 11 || now.getMonth() === 0) && results[0].status === 'fulfilled' && results[7].status === 'fulfilled';
    const yearSteps: YearSteps | null = turns
        ? { reviewYear, planningYear, review: reviewShare(yearlyReview), plan: planShare(planning), attach: null }
        : null;

    // Calculate time metrics (year, quarter, sprint)
    const yearStart = startOfYear(now);
    const yearEnd = endOfYear(now);
    const yearTotal = differenceInDays(yearEnd, yearStart) + 1;
    const yearRemaining = differenceInDays(yearEnd, now);
    const yearProgress = 100 - ((yearRemaining / yearTotal) * 100);

    const quarterStart = startOfQuarter(now);
    const quarterEnd = endOfQuarter(now);
    const quarterTotal = differenceInDays(quarterEnd, quarterStart) + 1;
    const quarterRemaining = differenceInDays(quarterEnd, now);
    const quarterProgress = 100 - ((quarterRemaining / quarterTotal) * 100);

    const timeMetrics = [
        {
            label: 'Year',
            percentage: 100 - yearProgress,
            remaining: `${yearRemaining}d left`,
        },
        {
            label: 'Quarter',
            percentage: 100 - quarterProgress,
            remaining: `${quarterRemaining}d left`,
        },
    ];

    // Add sprint metrics for all active sprints
    activeSprintsWithMetrics.forEach(sprint => {
        timeMetrics.push({
            label: `Sprint: ${sprint.name}`,
            percentage: 100 - sprint.sprintProgress,
            remaining: `${sprint.daysLeft}d left`,
        });
    });

    // Calculate dates with daily logs for calendar highlighting
    const datesWithLogs = recentLogs.map(log => new Date(log.date));

    return {
        planning,
        activeSprintsWithMetrics,
        endedSprint: activeSprints.find(s => dayKey(s.endDate) < todayKey) ?? null, // over, still waiting for a decision
        // A failed query must not look like a brand-new person
        hasAnySprint: rawRecentSprints.length > 0 || activeSprints.length > 0
            || results[1].status === 'rejected' || results[2].status === 'rejected',
        activeSprint, // Kept for backward compat
        activeSprints,
        runningSprints,
        upcomingSprints,
        recentSprints,
        todayLog,
        recentLogs,
        weekChange: changeThisWeek(weeklyReviews, now),
        isReviewDue: results[5].status === 'fulfilled' && isReviewDue(now, weeklyReviews, recentLogs.map((log) => dayKey(log.date))),
        latestMonthlyReview: monthlyReviews[0] || null,
        yearSteps,
        daysLeft,
        todayStatus,
        sprintDuration,
        currentDay,
        sprintProgress,
        consistencyData,
        prioritiesWithProgress,
        streak: dayStreak(parts, keptOn, now),
        servedGoals,
        timeMetrics,
        datesWithLogs,
        userId,
    };
};

const getCachedDashboardData = unstable_cache(
    fetchDashboardData,
    ['dashboard-data-3'],
    { tags: ['dashboard'], revalidate: 60 }
);

export async function getDashboardData() {
    const { user: { id, name, email } } = await getRequiredSession();
    const [timeZone, settings] = await Promise.all([getUserTimeZone(), getSettings(id)]);
    const now = subHours(appNow(timeZone), settings.dayStartsAt);
    const mine = { timeZone, settings, now, user: { id, name, email } };
    // How a promise is drawn is its own choice, and before that the one that was once made for all
    const withView = (data: Awaited<ReturnType<typeof fetchDashboardData>>) => ({
        ...data,
        prioritiesWithProgress: data.prioritiesWithProgress.map((card) => ({ ...card, look: { ...card.look, view: card.look.view ?? settings.view } })),
        ...mine,
    });
    try {
        return withView(await getCachedDashboardData(id, timeZone, settings.dayStartsAt, now.toDateString()));
    } catch (error) {
        console.error("Dashboard cache failed, falling back to direct fetch", error);
        return withView(await fetchDashboardData(id, timeZone, settings.dayStartsAt));
    }
}
