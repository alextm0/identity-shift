import { describe, it, expect } from "vitest";
import { buildAiExport, type AiExportData } from "@/use-cases/ai-export";
import { createMockDailyLog, createMockSprint } from "@/__tests__/mocks/db";
import type { DailyLog, PromiseLog, SprintWithDetails } from "@/lib/types";

const empty: AiExportData = {
    today: "2027-01-04", experiments: [], dailyLogs: [], promiseLogs: [],
    weeklyReviews: [], monthlyReviews: [], plans: [], yearlyReviews: [],
};

const at = (day: string) => new Date(`${day}T10:00:00Z`);

const promise = (id: string, over: object) => ({
    id, sprintId: "s", sprintGoalId: "g", text: id, type: "daily", scheduleDays: [0, 1, 2, 3, 4, 5, 6],
    weeklyTarget: null, sortOrder: 0, createdAt: at("2027-01-01"), updatedAt: at("2027-01-01"), ...over,
});

const experiment = createMockSprint({
    id: "s", name: "read", startDate: at("2027-01-01"), endDate: at("2027-01-28"), decision: null, decisionNote: null,
    goals: [{
        id: "g", sprintId: "s", goalId: "x", goalText: "sleep better", sortOrder: 0, createdAt: at("2027-01-01"),
        promises: [promise("read", {}), promise("run", { scheduleDays: [1] }), promise("gym", { type: "weekly", scheduleDays: null, weeklyTarget: 3 })],
    }] as SprintWithDetails["goals"],
});

const log = (day: string, over: Partial<DailyLog>) => createMockDailyLog({
    id: day, date: at(day), energy: null, sleepHours: null, win: null, proof: null, noticed: null, blockerTag: null, ...over,
});
const answer = (promiseId: string, day: string, completed: boolean) =>
    ({ id: promiseId + day, userId: "user-1", promiseId, date: at(day), dailyLogId: day, completed, createdAt: at(day) }) as PromiseLog;

const row = (text: string, day: string) => text.split("\n").find((l) => l.startsWith(`${day},`));

describe("buildAiExport", () => {
    it("reads sensibly with no data at all", () => {
        const text = buildAiExport(empty);
        expect(text).toContain("0 of 0 days are logged");
        expect(text).toContain("Nothing logged yet.");
    });

    it("tells kept, missed, not due and unlogged apart", () => {
        const text = buildAiExport({
            ...empty, experiments: [experiment],
            dailyLogs: [log("2027-01-01", { energy: 4 }), log("2027-01-02", {})],
            promiseLogs: [
                answer("read", "2027-01-01", true), answer("gym", "2027-01-01", false),
                answer("read", "2027-01-02", false), answer("gym", "2027-01-02", true),
            ],
        });
        expect(row(text, "2027-01-01")).toBe("2027-01-01,Fri,yes,1,-,0,4,,,,,,,");
        expect(row(text, "2027-01-02")).toBe("2027-01-02,Sat,yes,0,-,1,,,,,,,,");
        expect(row(text, "2027-01-03")).toBe("2027-01-03,Sun,no,,-,,,,,,,,,");
        expect(row(text, "2027-01-04")).toBe("2027-01-04,Mon,no,,,,,,,,,,,");
        expect(text).toContain("2 of 4 days are logged");
        expect(text).not.toContain("\n2027-01-05,");
    });

    it("keeps commas, quotes and new lines inside one cell", () => {
        const text = buildAiExport({
            ...empty, dailyLogs: [log("2027-01-01", { proof: 'wrote "ch. 1", then\nslept', noticed: "a|b" })],
        });
        expect(row(text, "2027-01-01")).toContain('"wrote ""ch. 1"", then / slept",a|b');
    });

    it("records the decision and what was learned", () => {
        const ended = { ...experiment, active: false, decision: "pivot", decisionNote: "mornings work" };
        const text = buildAiExport({ ...empty, experiments: [ended] });
        expect(text).toContain("ended, decision: pivot");
        expect(text).toContain("What I learned: mornings work");
    });

    it("warns about energy 3 only for days when it was preselected", () => {
        expect(buildAiExport({ ...empty, dailyLogs: [log("2026-12-20", { energy: 3 })] })).toContain("do not trust a 3");
        expect(buildAiExport({ ...empty, dailyLogs: [log("2027-01-01", { energy: 3 })] })).not.toContain("do not trust a 3");
    });

    it("leaves out the signature, brain dump and letter", () => {
        const plan = {
            year: 2027, futureIdentity: "calm", annualGoals: [], antiGoals: [], targetWheelOfLife: null,
            signatureImage: "SIGNATURE", brainDump: "BRAINDUMP", futureYouLetter: "LETTER",
        } as unknown as AiExportData["plans"][number];
        const text = buildAiExport({ ...empty, plans: [plan] });
        expect(text).toContain("Who I want to be: calm");
        expect(text).not.toMatch(/SIGNATURE|BRAINDUMP|LETTER/);
    });
});
