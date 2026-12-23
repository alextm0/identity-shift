import { DailyLog, SprintWithDetails, PromiseLog } from "@/lib/types";
import { startOfWeek, endOfWeek, subDays } from "date-fns";
import { isThere } from "./commitments";
import { localKey } from "./promise-days";
import { averageEnergy } from "./energy";
import { keptOf, owedTogether, samePromises } from "./streaks";
import { weekProgress as weekOfPromise } from "./today";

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

/** One row for each promise, also when it went on in a new experiment or was added again. */
function calculatePrioritySummary(promiseLogs: PromiseLog[], sprints: SprintWithDetails[], now: Date): Record<string, PromiseSummary> {
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
  const parts = sprints.flatMap((sprint) => (sprint.goals ?? []).flatMap((goal) =>
    (goal.promises ?? []).filter((p) => p?.id && p.text).map((promise) => ({ promise, sprint, goalId: goal.id, goalText: goal.goalText }))
  ));
  const kept = keptOf(parts, promiseLogs);

  return samePromises(parts.filter(({ promise }) => isThere(promise, localKey(weekStart), localKey(weekEnd)))).reduce((acc, same) => {
    const { promise, goalId, goalText } = same[same.length - 1];
    // How much of the week is behind them (0-1), counting only the days the
    // experiments ran: nobody is behind on the day they start.
    const ran = same.map(({ sprint }, i) => ({ promise: { id: String(i), type: 'daily', text: 'ran' }, sprint }));
    const daysThisWeek = owedTogether(ran, weekStart, weekEnd);
    const weekProgress = daysThisWeek > 0 ? owedTogether(ran, weekStart, subDays(now, 1)) / daysThisWeek : 0;

    const { kept: completionsThisWeek, target: weeklyTarget } = weekOfPromise(same, kept, now);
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
        goalId,
        goalText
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

export function calculateWeeklySummary(logs: DailyLog[], sprints: SprintWithDetails[], promiseLogs: PromiseLog[], now: Date = new Date()) {
  const prioritySummary = calculatePrioritySummary(promiseLogs, sprints, now);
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

