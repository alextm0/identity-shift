import { describe, it, expect } from "vitest";
import { buildExperiment, lastDayWhenEnded } from "@/use-cases/experiment";
import { averageEnergy } from "@/use-cases/energy";
import { ExperimentFormSchema, PromiseType } from "@/lib/validators";
import { dayKey } from "@/lib/date-utils";

const today = new Date(2027, 0, 1, 9, 30);
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const read = { text: "read 10 pages", type: PromiseType.DAILY, scheduleDays: EVERY_DAY };
const GOAL = "550e8400-e29b-41d4-a716-446655440000";

describe("ending an experiment", () => {
    it("counts today only when something was answered, or when it began today", () => {
        expect(lastDayWhenEnded("2027-01-01", "2027-01-10", true)).toBe("2027-01-10");
        expect(lastDayWhenEnded("2027-01-01", "2027-01-10", false)).toBe("2027-01-09");
        expect(lastDayWhenEnded("2027-01-10", "2027-01-10", false)).toBe("2027-01-10");
    });
});

describe("buildExperiment", () => {
    it("counts the last day: four weeks from January 1 end on January 28", () => {
        const e = buildExperiment({ promises: [read], weeks: 4 }, today);
        expect([dayKey(e.startDate), dayKey(e.endDate)]).toEqual(["2027-01-01", "2027-01-28"]);
    });

    it("puts promises for the same yearly goal together, and the others on their own", () => {
        const gym = { text: "gym", type: PromiseType.WEEKLY, weeklyTarget: 3, goalId: GOAL };
        const goals = buildExperiment({ promises: [read, gym, { ...gym, text: "swim" }], weeks: 2 }, today, new Map([[GOAL, "Get strong"]])).goals;
        expect(goals.map((g) => [g.goalText, g.promises.map((p) => p.text)])).toEqual([["read 10 pages", ["read 10 pages"]], ["Get strong", ["gym", "swim"]]]);
        expect(goals[1].goalId).toBe(GOAL);
        expect(goals[1].promises[0]).not.toHaveProperty("goalId");
    });

    it("uses the reason as the goal, or the promise itself without one", () => {
        expect(buildExperiment({ promises: [read], weeks: 2, why: "sleep" }, today).goals[0].goalText).toBe("sleep");
        expect(buildExperiment({ promises: [read], weeks: 2, why: "" }, today).goals[0].goalText).toBe("read 10 pages");
    });
});

describe("ExperimentFormSchema", () => {
    it("allows three promises and refuses a fourth", () => {
        expect(ExperimentFormSchema.safeParse({ promises: [read, read, read], weeks: 4 }).success).toBe(true);
        expect(ExperimentFormSchema.safeParse({ promises: [read, read, read, read], weeks: 4 }).success).toBe(false);
    });

    it("refuses a promise made of spaces", () => {
        expect(ExperimentFormSchema.safeParse({ promises: [{ ...read, text: "     " }], weeks: 4 }).success).toBe(false);
    });
});

describe("the days of a promise", () => {
    const ok = (promise: object) => ExperimentFormSchema.safeParse({ promises: [promise], weeks: 4 }).success;
    it("needs weekdays or a number, and no number for something to avoid", () => {
        expect(ok({ ...read, scheduleDays: [] })).toBe(false);
        expect(ok({ text: "gym", type: "weekly" })).toBe(false);
        expect(ok({ text: "gym", type: "weekly", weeklyTarget: 3 })).toBe(true);
        expect(ok({ text: "sugar", type: "weekly", weeklyTarget: 3, kind: "avoid" })).toBe(false);
        expect(ok({ ...read, kind: "avoid", cue: "in the evening", color: "red", icon: "phone", view: "weeks" })).toBe(true);
    });
});

describe("averageEnergy", () => {
    it("skips days without a chosen energy", () => {
        expect(averageEnergy([{ energy: 5 }, { energy: null }, { energy: 3 }])).toBe(4);
        expect(averageEnergy([{ energy: null }])).toBeNull();
    });
});
