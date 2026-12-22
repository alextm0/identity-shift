import { describe, expect, it } from "vitest";
import { buildYearRecord, goalChoices, wordsForToday, yearGoals } from "@/use-cases/year";
import type { PlanningWithTypedFields, SprintWithDetails } from "@/lib/types";

const THESIS = "8d1f4b8e-0000-4000-8000-000000000002";
const at = (day: string) => new Date(`${day}T10:00:00Z`);

const daily = { id: "p1", text: "Write", type: "daily", scheduleDays: [0, 1, 2, 3, 4, 5, 6], weeklyTarget: null };
const weekly = { id: "p2", text: "Gym", type: "weekly", scheduleDays: null, weeklyTarget: 3 };
const sprint = (start: string, end: string, promises: object[], goalId = THESIS) =>
    ({
        id: `s-${start}`, name: "Write daily", active: true, startDate: at(start), endDate: at(end),
        goals: [{ id: "g1", goalId, goalText: "x", promises }],
    }) as unknown as SprintWithDetails;
const kept = (promiseId: string, ...days: string[]) => days.map((d) => ({ promiseId, date: at(d), completed: true }));
const logs = (...days: string[]) => days.map((d) => ({ date: at(d) }));
const stateOf = (record: ReturnType<typeof buildYearRecord>, key: string) => record.days.find((d) => d.key === key);

describe("buildYearRecord", () => {
    const base = { year: 2026, today: new Date(2026, 11, 22, 21, 0) };

    it("has one entry per day, also in a leap year", () => {
        const empty = { sprints: [], logs: [], promiseLogs: [] };
        expect(buildYearRecord({ ...base, ...empty }).days).toHaveLength(365);
        expect(buildYearRecord({ ...base, year: 2028, ...empty }).days).toHaveLength(366);
    });

    it("counts a day as missed only while an experiment ran and once the day is over", () => {
        const record = buildYearRecord({
            ...base, sprints: [sprint("2026-12-20", "2027-01-16", [daily])], logs: logs("2026-12-20"), promiseLogs: kept("p1", "2026-12-20"),
        });
        expect(stateOf(record, "2026-12-19")?.state).toBe("outside");
        expect(stateOf(record, "2026-12-20")).toMatchObject({ state: "logged", ratio: 1 });
        expect(stateOf(record, "2026-12-21")?.state).toBe("missed");
        expect(stateOf(record, "2026-12-22")?.state).toBe("outside"); // today is still open
        expect(stateOf(record, "2026-12-23")?.state).toBe("future");
        expect(record).toMatchObject({ daysLogged: 1, daysMissed: 1 });
    });

    it("measures a goal only up to today", () => {
        const record = buildYearRecord({
            ...base, sprints: [sprint("2026-12-20", "2027-01-16", [daily])], logs: [], promiseLogs: kept("p1", "2026-12-20", "2026-12-22"),
        });
        expect(record.byGoal[THESIS]).toMatchObject({ kept: 2, target: 3 });
        expect(record.byGoal[THESIS].weeks).toEqual([
            { week: "2026-12-14", kept: 1, target: 1 },
            { week: "2026-12-21", kept: 1, target: 2 },
        ]);
    });

    it("splits the numbers at New Year, but a goal keeps what was done for it before", () => {
        const input = {
            today: new Date(2027, 0, 20), sprints: [sprint("2026-12-21", "2027-01-17", [daily])], logs: [],
            promiseLogs: kept("p1", "2026-12-31", "2027-01-01"),
        };
        expect(buildYearRecord({ year: 2026, ...input }).total).toMatchObject({ kept: 1, target: 11 });
        expect(buildYearRecord({ year: 2027, ...input }).total).toMatchObject({ kept: 1, target: 17 });
        expect(buildYearRecord({ year: 2027, ...input }).byGoal[THESIS]).toMatchObject({ kept: 2, target: 28 });
    });

    it("does not let an extra visit hide a missed week", () => {
        const record = buildYearRecord({
            ...base, sprints: [sprint("2026-12-07", "2026-12-20", [weekly])], logs: [],
            promiseLogs: kept("p2", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"),
        });
        expect(record.byGoal[THESIS]).toMatchObject({ kept: 3, target: 6 });
    });

    it("adds up every experiment that served the same goal", () => {
        const record = buildYearRecord({
            ...base, logs: [], promiseLogs: [],
            sprints: [sprint("2026-11-02", "2026-11-08", [daily]), sprint("2026-12-07", "2026-12-13", [{ ...daily, id: "p9" }])],
        });
        expect(record.byGoal[THESIS].target).toBe(14);
        expect(record.byGoal[THESIS].experiments).toHaveLength(2);
    });
});

describe("goals of a plan", () => {
    const plan = (over: object) => ({ year: 2027, annualGoals: [], goals: null, activeGoals: [], annualGoalIds: null, ...over }) as unknown as PlanningWithTypedFields;

    it("falls back to the chosen ids when there are no details", () => {
        const goals = [{ id: "a", text: "A" }, { id: "b", text: "B" }];
        expect(yearGoals(plan({ goals, annualGoalIds: ["b"] })).map((g) => g.id)).toEqual(["b"]);
        expect(yearGoals(null)).toEqual([]);
    });

    it("passes on the person's words, and picks one that has any", () => {
        const choices = goalChoices([plan({ annualGoals: [{ id: "a", text: "A", whyMatters: " " }, { id: "b", text: "B", whyMatters: "Because" }] }), null]);
        expect(choices).toEqual([{ id: "a", text: "A", year: 2027, why: undefined }, { id: "b", text: "B", year: 2027, why: "Because" }]);
        expect(wordsForToday(choices, new Date(2027, 0, 5))?.id).toBe("b");
        expect(wordsForToday([choices[0]], new Date(2027, 0, 5))).toBeNull();
    });
});
