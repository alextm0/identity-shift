import { randomUUID } from "crypto";
import { addDays } from "date-fns";
import type { ExperimentFormData, CreateSprintGoalData } from "@/lib/validators";
import { toStoredDay } from "@/lib/date-utils";
import type { CommitmentPromise, SprintWindow } from "./commitments";
import { isOwedOn, localDay } from "./promise-days";
import { shiftDay } from "./days-off";

const MAX_NAME = 80;

/**
 * The last day of an experiment that is ended today. Today is only part of it when something was answered for it, or
 * when it began today. Otherwise today belongs to what comes next, and would count as missed here.
 */
export const lastDayWhenEnded = (firstDay: string, today: string, answeredToday: boolean) =>
    answeredToday || firstDay >= today ? today : shiftDay(today, -1);

/**
 * What is skipped when an experiment is ended today: what today asked for and nobody marked. It stays visible as
 * skipped, and does not count against the person. A number of times a week is owed on no day, so it is left alone.
 */
export const skippedWhenEnded = <P extends CommitmentPromise & { id: string }>(
    promises: P[], window: SprintWindow, marked: Set<string>, today: string
): string[] => promises.filter((p) => !marked.has(p.id) && isOwedOn(p, window, localDay(today))).map((p) => p.id);

/**
 * Turns "I will do X for Y weeks" into the sprint it is stored as: one goal for each yearly goal served,
 * and one for the promises that stand alone.
 * `today` is the person's own day, from appNow(). `goalTexts` are the yearly goals by id.
 */
export function buildExperiment(input: ExperimentFormData, today: Date, goalTexts: Map<string, string> = new Map()) {
    const first = input.promises[0].text;
    const name = first.length > MAX_NAME ? `${first.slice(0, MAX_NAME - 1)}…` : first;

    const groups = new Map<string | null, CreateSprintGoalData["promises"]>();
    for (const { goalId, ...promise } of input.promises) {
        const key = goalId ?? null;
        groups.set(key, [...(groups.get(key) ?? []), promise]);
    }
    const goals: CreateSprintGoalData[] = [...groups].map(([goalId, promises], index) => ({
        goalId: goalId ?? randomUUID(), // without a yearly goal it stands alone
        goalText: (index === 0 && input.why) || (goalId && goalTexts.get(goalId)) || promises[0].text.slice(0, MAX_NAME),
        promises,
    }));

    const totalDays = input.days ?? input.weeks * 7;
    return {
        name,
        question: input.why || null,
        betDays: input.bet ?? null,
        startDate: toStoredDay(today),
        endDate: toStoredDay(addDays(today, totalDays - 1)), // the last day counts
        goals,
    };
}
