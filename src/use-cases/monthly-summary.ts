import { DailyLog, SprintWithDetails, PromiseLog } from "@/lib/types";
import { addDays, eachWeekOfInterval, endOfWeek, isSameDay, differenceInCalendarDays, format, max, min } from "date-fns";
import { averageEnergy } from "./energy";
import { GoalSummary } from "./weekly-summary";
import { daysToWrite, isDayOff, shiftDay } from "./days-off";
import { commitmentInWindow, commitmentOverRange } from "./commitments";

export interface WeeklySummaryForMonth {
  weekNumber: number;
  weekStart: Date;
  weekEnd: Date;
  kept: number;
  committed: number;
  ratio: number;
}

export interface CalendarDayData {
  date: Date;
  hasLog: boolean;
  /** A day off, on which nothing was owed. */
  off: boolean;
  kept: number;
  committed: number;
  ratio: number;
}

export interface MonthlyGoalSummary extends GoalSummary {
  trend: 'up' | 'down' | 'stable';
}

/** Days logged in a row. Days off in between do not end it. */
function calculateLongestStreak(logs: DailyLog[], { daysOff }: SprintWithDetails): number {
  if (logs.length === 0) return 0;

  const sortedDates = logs.map(log => new Date(log.date)).sort((a, b) => a.getTime() - b.getTime());
  let longestStreak = 1;
  let currentStreak = 1;

  for (let i = 1; i < sortedDates.length; i++) {
    const before = sortedDates[i - 1].toISOString().slice(0, 10);
    const between = Array.from({ length: Math.max(0, differenceInCalendarDays(sortedDates[i], sortedDates[i - 1]) - 1) }, (_, k) => shiftDay(before, k + 1));
    const daysDiff = differenceInCalendarDays(sortedDates[i], sortedDates[i - 1]) - between.filter((key) => isDayOff(daysOff, key)).length;
    if (daysDiff === 1) {
      currentStreak++;
      longestStreak = Math.max(longestStreak, currentStreak);
    } else {
      currentStreak = 1;
    }
  }

  return longestStreak;
}

function calculateWeeklySummaries(
  promiseLogs: PromiseLog[],
  sprint: SprintWithDetails,
  monthStart: Date,
  monthEnd: Date,
  through: Date
): WeeklySummaryForMonth[] {
  const weeks = eachWeekOfInterval(
    { start: monthStart, end: monthEnd },
    { weekStartsOn: 1 }
  );

  const allPromises = sprint.goals?.flatMap(g => g.promises || []) || [];

  return weeks.map((weekStart, index) => {
    const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
    const weekPromiseLogs = promiseLogs.filter(log => {
      const logDate = new Date(log.date);
      return logDate >= weekStart && logDate <= weekEnd;
    });

    const keptThisWeek = weekPromiseLogs.filter(p => p.completed).length;

    const committedThisWeek = allPromises.reduce(
      (sum, p) => sum + commitmentInWindow(p, weekStart, min([weekEnd, through]), sprint),
      0
    );

    return {
      weekNumber: index + 1,
      weekStart,
      weekEnd,
      kept: keptThisWeek,
      committed: committedThisWeek,
      ratio: committedThisWeek > 0 ? keptThisWeek / committedThisWeek : 0
    };
  });
}

function calculateCalendarData(
  monthlyLogs: DailyLog[],
  promiseLogs: PromiseLog[],
  sprint: SprintWithDetails,
  monthStart: Date,
  monthEnd: Date
): CalendarDayData[] {
  const days: CalendarDayData[] = [];
  const allPromises = sprint.goals?.flatMap(g => g.promises || []) || [];

  const currentDate = new Date(monthStart);
  while (currentDate <= monthEnd) {
    const dayLogs = monthlyLogs.filter(log => isSameDay(new Date(log.date), currentDate));
    const dayPromises = promiseLogs.filter(log => isSameDay(new Date(log.date), currentDate));

    const weeklyIds = new Set(allPromises.filter(p => p.type === 'weekly').map(p => p.id));
    // Ticking a weekly promise must not push a day above 100%: it is not in the daily target.
    const kept = dayPromises.filter(p => p.completed && !weeklyIds.has(p.promiseId)).length;
    // Daily promises scheduled for this day, only while the sprint runs.
    // Weekly-target promises are judged per week, not per day.
    const committed = allPromises
      .filter(p => p.type !== 'weekly')
      .reduce((sum, p) => sum + commitmentInWindow(p, currentDate, currentDate, sprint), 0);

    days.push({
      date: new Date(currentDate),
      hasLog: dayLogs.length > 0,
      off: isDayOff(sprint.daysOff, format(currentDate, "yyyy-MM-dd")),
      kept,
      committed,
      ratio: committed > 0 ? Math.min(1, kept / committed) : (kept > 0 ? 1 : 0)
    });

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return days;
}

function calculateGoalSummaries(
  promiseLogs: PromiseLog[],
  sprint: SprintWithDetails,
  monthStart: Date,
  monthEnd: Date
): MonthlyGoalSummary[] {
  const goalMap = new Map<string, MonthlyGoalSummary>();

  const allPromises = (sprint.goals?.flatMap((goal) =>
    goal.promises?.map((p) => ({ ...p, goalText: goal.goalText, goalId: goal.id })) || []
  ) || []).filter(p => p && p.id && p.text);

  allPromises.forEach(promise => {
    const goalId = promise.goalId;

    if (!goalMap.has(goalId)) {
      goalMap.set(goalId, {
        goalId,
        goalText: promise.goalText,
        promises: [],
        totalKept: 0,
        totalTarget: 0,
        ratio: 0,
        trend: 'stable'
      });
    }

    const goal = goalMap.get(goalId)!;
    const completionsThisMonth = promiseLogs.filter(log =>
      log.promiseId === promise.id && log.completed
    ).length;

    const monthlyTarget = commitmentOverRange(promise, monthStart, monthEnd, sprint);

    goal.totalKept += completionsThisMonth;
    goal.totalTarget += monthlyTarget;
  });

  goalMap.forEach(goal => {
    goal.ratio = goal.totalTarget > 0 ? goal.totalKept / goal.totalTarget : 0;
    // For now, trend is based on ratio (could be enhanced with historical data)
    goal.trend = goal.ratio >= 0.8 ? 'up' : goal.ratio < 0.5 ? 'down' : 'stable';
  });

  return Array.from(goalMap.values());
}

export function calculateMonthlySummary(
  allLogs: DailyLog[],
  sprint: SprintWithDetails,
  allPromiseLogs: PromiseLog[],
  monthStart: Date,
  monthEnd: Date,
  today: Date = monthEnd
) {
  // Only days inside the sprint count; anything logged outside it is ignored.
  const dayKey = (d: Date | string) => new Date(d).toISOString().slice(0, 10);
  const sprintFirst = dayKey(sprint.startDate);
  const sprintLast = dayKey(sprint.endDate);
  const inSprint = (d: Date | string) => dayKey(d) >= sprintFirst && dayKey(d) <= sprintLast;
  const logs = allLogs.filter(l => inSprint(l.date));
  const promiseLogs = allPromiseLogs.filter(p => inSprint(p.date));
  const totalPromisesKept = promiseLogs.filter(p => p.completed).length;
  const daysLogged = logs.length;
  // Judge only days that have happened, while the experiment was running.
  const through = min([monthEnd, today]);
  const firstToLog = max([monthStart, new Date(sprint.startDate)]);
  const length = Math.max(0, differenceInCalendarDays(min([through, new Date(sprint.endDate)]), firstToLog) + 1);
  const daysToLog = daysToWrite(
    Array.from({ length }, (_, i) => format(addDays(firstToLog, i), "yyyy-MM-dd")), sprint.daysOff, new Set(logs.map((l) => dayKey(l.date)))
  );

  const totalPromisesTarget = (sprint.goals?.flatMap(g => g.promises || []) || []).reduce(
    (sum, p) => sum + commitmentOverRange(p, monthStart, through, sprint),
    0
  );

  const weeklySummaries = calculateWeeklySummaries(promiseLogs, sprint, monthStart, monthEnd, through);
  const calendarData = calculateCalendarData(logs, promiseLogs, sprint, monthStart, monthEnd);
  const goalSummaries = calculateGoalSummaries(promiseLogs, sprint, monthStart, through);

  const longestStreak = calculateLongestStreak(logs, sprint);

  const avgEnergy = averageEnergy(logs);

  return {
    totalPromisesKept,
    totalPromisesTarget,
    promisesKeptRatio: totalPromisesTarget > 0 ? totalPromisesKept / totalPromisesTarget : 0,
    daysLogged,
    daysToLog,
    longestStreak,
    avgEnergy,
    weeklySummaries,
    calendarData,
    goalSummaries
  };
}
