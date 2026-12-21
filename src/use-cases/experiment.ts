import { randomUUID } from "crypto";
import { addDays } from "date-fns";
import { PromiseType, type ExperimentFormData, type CreateSprintGoalData } from "@/lib/validators";
import { toStoredDay } from "@/lib/date-utils";

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const MAX_NAME = 80;

/**
 * Turns "I will do X for Y weeks" into the sprint it is stored as.
 * `today` is the person's own day, from appNow().
 */
export function buildExperiment(input: ExperimentFormData, today: Date) {
    const first = input.promises[0].text;
    const name = first.length > MAX_NAME ? `${first.slice(0, MAX_NAME - 1)}…` : first;
    const goal: CreateSprintGoalData = {
        goalId: randomUUID(), // stands alone: not linked to a yearly plan
        goalText: input.why || name,
        promises: input.promises.map((p) =>
            p.timesPerWeek === 7
                ? { text: p.text, type: PromiseType.DAILY, scheduleDays: EVERY_DAY }
                : { text: p.text, type: PromiseType.WEEKLY, weeklyTarget: p.timesPerWeek }
        ),
    };

    return {
        name,
        startDate: toStoredDay(today),
        endDate: toStoredDay(addDays(today, input.weeks * 7 - 1)), // the last day counts
        goals: [goal],
    };
}
