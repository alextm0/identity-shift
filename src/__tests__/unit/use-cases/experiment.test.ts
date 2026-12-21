import { describe, it, expect } from "vitest";
import { buildExperiment } from "@/use-cases/experiment";
import { averageEnergy } from "@/use-cases/energy";
import { ExperimentFormSchema } from "@/lib/validators";
import { dayKey } from "@/lib/date-utils";

const today = new Date(2027, 0, 1, 9, 30);
const read = { text: "read 10 pages", timesPerWeek: 7 };

describe("buildExperiment", () => {
    it("counts the last day: four weeks from January 1 end on January 28", () => {
        const e = buildExperiment({ promises: [read], weeks: 4 }, today);
        expect([dayKey(e.startDate), dayKey(e.endDate)]).toEqual(["2027-01-01", "2027-01-28"]);
    });

    it("stores every day as daily and anything less as a weekly target", () => {
        const e = buildExperiment({ promises: [read, { text: "gym", timesPerWeek: 3 }], weeks: 2 }, today);
        expect(e.goals[0].promises).toEqual([
            { text: "read 10 pages", type: "daily", scheduleDays: [0, 1, 2, 3, 4, 5, 6] },
            { text: "gym", type: "weekly", weeklyTarget: 3 },
        ]);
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
        expect(ExperimentFormSchema.safeParse({ promises: [{ text: "     ", timesPerWeek: 7 }], weeks: 4 }).success).toBe(false);
    });
});

describe("averageEnergy", () => {
    it("skips days without a chosen energy", () => {
        expect(averageEnergy([{ energy: 5 }, { energy: null }, { energy: 3 }])).toBe(4);
        expect(averageEnergy([{ energy: null }])).toBeNull();
    });
});
