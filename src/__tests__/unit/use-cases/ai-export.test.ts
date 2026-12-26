import { describe, it, expect } from "vitest";
import { buildAiExport, type AiExportData } from "@/use-cases/ai-export";
import { createMockDailyLog, createMockSprint } from "@/__tests__/mocks/db";
import type { DailyLog, PromiseLog, SprintWithDetails } from "@/lib/types";

const empty: AiExportData = {
    today: "2027-01-04", experiments: [], dailyLogs: [], promiseLogs: [],
    weeklyReviews: [], monthlyReviews: [], plans: [], yearlyReviews: [], feelings: [], habitDays: [],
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

    it("says what the experiment asked, and how the bet went", () => {
        const text = buildAiExport({
            ...empty, experiments: [{ ...experiment, question: "Do I sleep better?", betDays: 3 } as SprintWithDetails],
            dailyLogs: [log("2027-01-01", {})],
            promiseLogs: [answer("read", "2027-01-01", true)],
        });
        expect(text).toContain("What I wanted to find out: Do I sleep better?");
        expect(text).toContain("My bet: 3 days kept. So far: 1.");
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
        expect(row(text, "2027-01-03")).toBe("2027-01-03,Sun,no,0,-,,,,,,,,,");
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

    it("adds check-ins and habits, and what was written there only when asked", () => {
        const feelings = [{
            day: "2027-01-02", at: "2027-01-02T21:05", feelings: ["Calm", "Pleased"], people: ["Friends"], places: [], events: null,
            note: "PRIVATE one", sleepHours: 7.5, exerciseMin: null, meditationMin: 10,
        }] as unknown as AiExportData["feelings"];
        const habitDays = [{
            day: "2027-01-02", habit: "Smoking", kind: "avoid", state: "kept", amount: 0, goal: 1, unit: null, note: "PRIVATE two",
        }] as unknown as AiExportData["habitDays"];
        const text = buildAiExport({ ...empty, feelings, habitDays });
        expect(row(text, "2027-01-02")).toBe("2027-01-02,Sat,no,,,,,,,,7.5,Calm; Pleased,,10");
        expect(text).toContain("2027-01-02,21:05,Calm; Pleased,\"pleasant, low energy\"\n");
        // Who someone was with is as private as what they wrote
        expect(text).not.toContain("Friends");
        expect(text).toContain("2027-01-02,Smoking (to avoid),kept,0,1,");
        expect(text).not.toContain("PRIVATE");
        expect(buildAiExport({ ...empty, feelings, habitDays }, { withJournal: true })).toMatch(/Friends,,,PRIVATE one[^]*PRIVATE two/);
    });

    it("keeps to the chosen period", () => {
        const data = { ...empty, experiments: [experiment], dailyLogs: [log("2027-01-01", { proof: "Page one" }), log("2027-01-03", { proof: "late" })] };
        const text = buildAiExport(data, { from: "2027-01-03" });
        expect(text).toContain("1 of 2 days are logged, from 2027-01-03 to 2027-01-04");
        expect(text).not.toContain("Page one");
        expect(text).toContain("from before 2027-01-03 are left out. Yearly reviews and plans are all here.");
    });

    it("explains a promise about something to avoid", () => {
        const avoid = { ...experiment, goals: [{ ...experiment.goals[0], promises: [promise("scroll", { kind: "avoid", cue: "in bed" })] }] };
        const text = buildAiExport({ ...empty, experiments: [avoid as SprintWithDetails] });
        expect(text).toContain("- P1: scroll (to avoid, every day, in bed)");
        expect(text).toContain("1 = it did not happen");
    });

    it("includes what was written on a single promise, by its column", () => {
        const notes = [{ promiseId: "run", date: at("2027-01-04"), text: "Rain, \"short\" loop" }, { promiseId: "gone", date: at("2027-01-02"), text: "orphan" }];
        const text = buildAiExport({ ...empty, experiments: [experiment], notes });
        expect(text).toContain("## Comments on single promises");
        expect(row(text, "2027-01-04,P2")).toBe('2027-01-04,P2,"Rain, ""short"" loop"');
        expect(text).not.toContain("orphan");
    });
});
