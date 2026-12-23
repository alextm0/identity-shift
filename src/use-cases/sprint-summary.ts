import { DailyLog, SprintWithDetails, PromiseLog } from "@/lib/types";
import { differenceInDays, startOfDay } from "date-fns";
import { daysToWrite, shiftDay } from "./days-off";
import { averageEnergy } from "./energy";
import { keptTotal } from "./kept-total";
import { keptDays, localDay } from "./promise-days";

export interface SprintPromiseSummary {
    promiseId: string;
    label: string;
    actual: number;
    target: number; // For whole sprint
    ratio: number;
    type: 'daily' | 'weekly';
    goalId: string;
    goalText: string;
}

export interface SprintGoalSummary {
    goalId: string;
    goalText: string;
    promises: SprintPromiseSummary[];
    totalKept: number;
    totalTarget: number;
    ratio: number;
}

export interface SprintSummary {
    goalSummaries: SprintGoalSummary[];
    avgEnergy: number | null;
    logsCount: number;
    totalPromisesKept: number;
    totalPromisesTarget: number;
    sprintDurationDays: number;
    elapsedDays: number;
    /** The days so far, without the days off on which nothing was written. */
    daysToLog: number;
    velocity: number; // promises per day
}

const isoDay = (d: Date | string) => new Date(d).toISOString().slice(0, 10);

export function calculateSprintSummary(allLogs: DailyLog[], sprint: SprintWithDetails, promiseLogs: PromiseLog[], now: Date = new Date()): SprintSummary {
    // A log saved for a day before the sprint started (or after it ended) is not part of the sprint
    const first = isoDay(sprint.startDate);
    const last = isoDay(sprint.endDate);
    const logs = allLogs.filter(l => isoDay(l.date) >= first && isoDay(l.date) <= last);
    const sprintStart = startOfDay(new Date(sprint.startDate));
    const sprintEnd = startOfDay(new Date(sprint.endDate));
    const today = startOfDay(now);

    const sprintDurationDays = differenceInDays(sprintEnd, sprintStart) + 1;
    const elapsedDays = Math.min(sprintDurationDays, Math.max(0, differenceInDays(today, sprintStart) + 1));

    const written = new Set(logs.map((l) => isoDay(l.date)));
    const keys = Array.from({ length: Math.max(0, sprintDurationDays) }, (_, i) => shiftDay(first, i));
    const daysToLog = daysToWrite(keys.slice(0, elapsedDays), sprint.daysOff, written);

    // 1. Calculate summaries for each promise
    const allPromises = (sprint.goals?.flatMap((goal) =>
        goal.promises?.map((p) => ({ ...p, goalText: goal.goalText, goalId: goal.id })) || []
    ) || []).filter(p => p && p.id);

    const promiseSummaries: Record<string, SprintPromiseSummary> = {};

    // The same rule as Statistics and the month: week by week, so extra days never hide a miss
    const kept = keptDays(promiseLogs);
    allPromises.forEach(promise => {
        const total = keptTotal([{ promise, sprint }], kept, localDay(sprint.startDate), localDay(sprint.endDate));

        promiseSummaries[promise.id] = {
            promiseId: promise.id,
            label: promise.text,
            actual: total.kept,
            target: total.target,
            ratio: total.target > 0 ? total.kept / total.target : 0,
            type: promise.type as 'daily' | 'weekly',
            goalId: promise.goalId,
            goalText: promise.goalText
        };
    });

    // 2. Group by goal
    // A total is counted over its promises together, so one that was archived and added again is asked for once
    const totalOf = (parts: typeof allPromises) =>
        keptTotal(parts.map((promise) => ({ promise, sprint })), kept, localDay(sprint.startDate), localDay(sprint.endDate));
    const goalMap = new Map<string, SprintGoalSummary>();
    Object.values(promiseSummaries).forEach(ps => {
        if (!goalMap.has(ps.goalId)) {
            goalMap.set(ps.goalId, {
                goalId: ps.goalId,
                goalText: ps.goalText,
                promises: [],
                totalKept: 0,
                totalTarget: 0,
                ratio: 0
            });
        }
        const g = goalMap.get(ps.goalId)!;
        g.promises.push(ps);
    });

    goalMap.forEach(g => {
        const total = totalOf(allPromises.filter(p => p.goalId === g.goalId));
        g.totalKept = total.kept;
        g.totalTarget = total.target;
        g.ratio = g.totalTarget > 0 ? g.totalKept / g.totalTarget : 0;
    });

    const goalSummaries = Array.from(goalMap.values());
    const { kept: totalPromisesKept, target: totalPromisesTarget } = totalOf(allPromises);

    const avgEnergy = averageEnergy(logs);

    return {
        goalSummaries,
        avgEnergy,
        logsCount: logs.length,
        totalPromisesKept,
        totalPromisesTarget,
        sprintDurationDays,
        elapsedDays,
        daysToLog,
        velocity: elapsedDays > 0 ? totalPromisesKept / elapsedDays : 0
    };
}
