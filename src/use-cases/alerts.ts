import { DailyLog } from "@/lib/types";
import { WeeklySummary, PromiseSummary } from "@/use-cases/weekly-summary";

export function generateAlerts(logs: DailyLog[], summary: WeeklySummary) {
  const alerts: string[] = [];

  // Visibility gap (most important - put first)
  const daysLogged = logs.length;
  if (daysLogged < 5) {
    alerts.push(`VISIBILITY_GAP: ${daysLogged} of 7 days logged this week. The other days are unknown.`);
  }

  // Critical Energy Level
  if (daysLogged >= 3 && summary.avgEnergy !== null && summary.avgEnergy < 3) {
    alerts.push(`CRITICAL_ENERGY_LEVEL: Average energy is ${summary.avgEnergy.toFixed(1)}. Rest may matter more than effort.`);
  }

  // Simulation Trap
  if (daysLogged >= 3 && summary.motionUnits > summary.actionUnits) {
    alerts.push(`SIMULATION_TRAP: Motion (${summary.motionUnits}) exceeds Action (${summary.actionUnits}). Stop planning, start doing.`);
  }

  // Scope overload
  const missedTargets = Object.values(summary.prioritySummary).filter((p: PromiseSummary) => p.ratio < 0.5).length;
  if (missedTargets >= 2) {
    alerts.push(`SCOPE_OVERLOAD: ${missedTargets} promises kept less than half the time. Fewer or smaller may work better.`);
  }

  // Promises at risk
  if (summary.promisesAtRisk > 0) {
    alerts.push(`PROMISE_AT_RISK: ${summary.promisesAtRisk === 1 ? '1 promise is' : `${summary.promisesAtRisk} promises are`} behind this week.`);
  }

  // Keep max 3 alerts as per design
  return alerts.slice(0, 3);
}


