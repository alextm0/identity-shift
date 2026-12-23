import { DailyLog, SprintWithDetails, PromiseLog } from "@/lib/types";
import { startOfWeek, endOfWeek, subDays } from "date-fns";
import { commitmentInWindow, isThere } from "./commitments";
import { localKey } from "./promise-days";
import { averageEnergy } from "./energy";

export interface PromiseSummary {
  promiseId: string;
  label: string;
  actual: number;
  target: number;
  ratio: number;
  status: 'on-track' | 'at-risk' | 'missed';
  type: 'daily' | 'weekly';
  goalId: string;
  goalText: string;
}

export interface GoalSummary {
  goalId: string;
  goalText: string;
  promises: PromiseSummary[];
  totalKept: number;
  totalTarget: number;
  ratio: number;
}

export interface WeeklySummary {
  prioritySummary: Record<string, PromiseSummary>;
  goalSummaries: GoalSummary[];
  avgEnergy: number | null;
  totalActualUnits: number;
  actionUnits: number;
  motionUnits: number;
  logsCount: number;
  totalPromisesKept: number;
  totalPromisesTarget: number;
  promisesAtRisk: number;
}

function calculatePromiseStatus(
  actual: number,
  target: number,
  _promiseType: 'daily' | 'weekly',
  weekProgress: number // 0-1 (how much of the week has passed)
): 'on-track' | 'at-risk' | 'missed' {
  if (target <= 0) return 'on-track';
  const ratio = actual / target;

  // If we've already hit the target, we're on track
  if (ratio >= 1) return 'on-track';

  // If the week is over (or nearly over), check if we missed
  if (weekProgress > 0.85) {
    return ratio < 0.7 ? 'missed' : 'at-risk';
  }

  // For ongoing week, check if we're on pace
  // Expected progress = weekProgress * target
  const expectedProgress = weekProgress * target;

  if (actual >= expectedProgress * 0.8) return 'on-track';
  return 'at-risk';
}

function calculatePrioritySummary(promiseLogs: PromiseLog[], sprint: SprintWithDetails, now: Date): Record<string, PromiseSummary> {
  const allPromises = (sprint.goals?.flatMap((goal) =>
    goal.promises?.map((p) => ({ ...p, goalText: goal.goalText, goalId: goal.id })) || []
  ) || []).filter(p => p && p.id && p.text) // Filter out null/undefined promises
    .filter((p) => isThere(p, localKey(startOfWeek(now, { weekStartsOn: 1 })), localKey(endOfWeek(now, { weekStartsOn: 1 }))));

  // How much of the week is behind them (0-1), counting only the days the
  // experiment ran: nobody is behind on the day they start.
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const daysUntil = (end: Date) => commitmentInWindow({ type: 'daily' }, weekStart, end, sprint);
  const daysThisWeek = daysUntil(endOfWeek(now, { weekStartsOn: 1 }));
  const weekProgress = daysThisWeek > 0 ? daysUntil(subDays(now, 1)) / daysThisWeek : 0;

  return allPromises.reduce((acc, promise) => {
    const completionsThisWeek = promiseLogs.filter(log =>
      log.promiseId === promise.id && log.completed
    ).length;

    // Only count the days of this week that fall inside the sprint
    const weeklyTarget = commitmentInWindow(
      promise,
      weekStart,
      endOfWeek(now, { weekStartsOn: 1 }),
      sprint
    );
    // What was kept beyond what was owed must not hide what another promise missed
    const counted = Math.min(completionsThisWeek, weeklyTarget);
    const ratio = weeklyTarget > 0 ? counted / weeklyTarget : 0;

    const status = calculatePromiseStatus(
      completionsThisWeek,
      weeklyTarget,
      promise.type as 'daily' | 'weekly',
      weekProgress
    );

    return {
      ...acc,
      [promise.id]: {
        promiseId: promise.id,
        label: promise.text,
        actual: counted,
        target: weeklyTarget,
        ratio,
        status,
        type: promise.type as 'daily' | 'weekly',
        goalId: promise.goalId,
        goalText: promise.goalText
      }
    };
  }, {} as Record<string, PromiseSummary>);
}

function groupPromisesByGoal(promiseSummary: Record<string, PromiseSummary>): GoalSummary[] {
  const goalMap = new Map<string, GoalSummary>();

  Object.values(promiseSummary).forEach(promise => {
    if (!goalMap.has(promise.goalId)) {
      goalMap.set(promise.goalId, {
        goalId: promise.goalId,
        goalText: promise.goalText,
        promises: [],
        totalKept: 0,
        totalTarget: 0,
        ratio: 0
      });
    }

    const goal = goalMap.get(promise.goalId)!;
    goal.promises.push(promise);
    goal.totalKept += promise.actual;
    goal.totalTarget += promise.target;
  });

  // Calculate ratios for each goal
  goalMap.forEach(goal => {
    goal.ratio = goal.totalTarget > 0 ? goal.totalKept / goal.totalTarget : 0;
  });

  return Array.from(goalMap.values());
}

function calculateUnitMetrics(promiseLogs: PromiseLog[]): { totalActualUnits: number; actionUnits: number; motionUnits: number } {
  const totalCompleted = promiseLogs.filter(l => l.completed).length;

  // For now, in the new system, we treat all kept promises as Action Units
  // until we have a way to distinguish them in the schema.
  return {
    totalActualUnits: totalCompleted,
    actionUnits: totalCompleted,
    motionUnits: 0,
  };
}

export function calculateWeeklySummary(logs: DailyLog[], sprint: SprintWithDetails, promiseLogs: PromiseLog[], now: Date = new Date()) {
  const prioritySummary = calculatePrioritySummary(promiseLogs, sprint, now);
  const goalSummaries = groupPromisesByGoal(prioritySummary);
  const avgEnergy = averageEnergy(logs);
  const { totalActualUnits, actionUnits, motionUnits } = calculateUnitMetrics(promiseLogs);

  // Calculate total promises kept and total target across all goals
  const totalPromisesKept = goalSummaries.reduce((sum, goal) => sum + goal.totalKept, 0);
  const totalPromisesTarget = goalSummaries.reduce((sum, goal) => sum + goal.totalTarget, 0);

  // Count promises at risk
  const promisesAtRisk = Object.values(prioritySummary).filter(p => p.status === 'at-risk').length;

  return {
    prioritySummary,
    goalSummaries,
    avgEnergy,
    totalActualUnits,
    actionUnits,
    motionUnits,
    logsCount: logs.length,
    totalPromisesKept,
    totalPromisesTarget,
    promisesAtRisk
  };
}

