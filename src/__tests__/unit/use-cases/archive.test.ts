import { describe, expect, it } from "vitest";
import type { DailyLog, SprintWithDetails } from "@/lib/types";
import { buildAiExport, type AiExportData } from "@/use-cases/ai-export";
import { archive, bringBack, canBringBack, notArchived } from "@/use-cases/archive";
import { daysKept } from "@/use-cases/bet";
import { commitmentInWindow } from "@/use-cases/commitments";
import { promisesOnDay } from "@/use-cases/day";
import { buildDays } from "@/use-cases/days";
import { experimentRecord } from "@/use-cases/experiment-record";
import { calculateMonthlySummary } from "@/use-cases/monthly-summary";
import { daysSinceKept, isOwedOn, promiseDays } from "@/use-cases/promise-days";
import { calculateSprintSummary } from "@/use-cases/sprint-summary";
import { buildStatistics } from "@/use-cases/statistics";
import { promiseStreak } from "@/use-cases/streaks";
import { isDueToday } from "@/use-cases/today";
import { weekOf } from "@/use-cases/week-review";
import { calculateWeeklySummary } from "@/use-cases/weekly-summary";
import { buildYearRecord } from "@/use-cases/year";

const TODAY = "2026-12-23"; // Wednesday
const now = new Date(2026, 11, 23, 9, 30);
const key = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;
const at = (d: number) => new Date(`${key(d)}T10:00:00Z`);
const local = (d: number, hour = 0) => new Date(2026, 11, d, hour);
const set = (...days: number[]) => new Set(days.map(key));

const write = { id: "write", seriesId: "write", text: "Write", type: "daily", kind: "do", scheduleDays: [0, 1, 2, 3, 4, 5, 6] };
const read = { ...write, id: "read", seriesId: "read", text: "Read" };
const gym = { id: "gym", text: "Gym", type: "weekly", kind: "do", weeklyTarget: 3 };
/** Runs from Tuesday, December 1, to Thursday, December 31. */
const sprint = (promises: object[]) => ({
  id: "s", name: "Try", active: true, startDate: at(1), endDate: at(31),
  goals: [{ id: "g", goalId: "y", goalText: "Goal", promises }],
}) as unknown as SprintWithDetails;
const mark = (promiseId: string, d: number, completed = true) => ({ promiseId, date: at(d), completed });
const log = (d: number) => ({ id: key(d), date: at(d), energy: null }) as DailyLog;

describe("archiving a promise", () => {
  const three = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("starts today, or tomorrow when today has an answer", () => {
    expect(archive(three, "a", TODAY, false)).toEqual({ archivedOn: TODAY });
    expect(archive(three, "a", "2026-12-31", true)).toEqual({ archivedOn: "2027-01-01" });
  });

  it("keeps at least one, and archives nothing twice", () => {
    expect(archive([{ id: "a" }, { id: "b", archivedOn: key(20) }], "a", TODAY, false)).toEqual({ problem: "This is the only promise left. End the experiment instead." });
    expect(archive([{ id: "a", archivedOn: key(20) }, { id: "b" }], "a", TODAY, false)).toHaveProperty("problem");
  });

  it("can be undone until the day after, when there is a place", () => {
    const put = (archivedOn: string, others = 1) => [{ id: "a", archivedOn }, ...Array.from({ length: others }, (_, i) => ({ id: `${i}` }))];
    expect(bringBack(put(key(23)), "a", TODAY)).toEqual({ archivedOn: null });
    expect(bringBack(put(key(22)), "a", TODAY)).toEqual({ archivedOn: null });
    expect(bringBack(put(key(24)), "a", TODAY)).toEqual({ archivedOn: null });
    expect(bringBack(put(key(21)), "a", TODAY)).toHaveProperty("problem");
    expect(bringBack(put(key(23), 3), "a", TODAY)).toEqual({ problem: "There are 3 promises already. Archive another one first." });
    expect(bringBack(three, "a", TODAY)).toHaveProperty("problem");
    expect([canBringBack(put(key(22)), key(22), TODAY), canBringBack(put(key(21)), key(21), TODAY), canBringBack(put(key(23), 3), key(23), TODAY)]).toEqual([true, false, false]);
    expect(notArchived(put(key(23), 2))).toHaveLength(2);
  });
});

describe("a promise that is there for a part of its experiment", () => {
  const week = [local(14), local(20)] as const; // Monday to Sunday

  it("is owed until the day before it was archived, and from the day it was added", () => {
    const owed = (over: object, d: number) => isOwedOn({ ...write, ...over }, sprint([]), local(d, 9));
    expect([16, 17, 18].map((d) => owed({ archivedOn: key(17) }, d))).toEqual([true, false, false]);
    expect([16, 17, 18].map((d) => owed({ startsOn: key(17) }, d))).toEqual([false, true, true]);
  });

  it("asks for less in the week it leaves or joins", () => {
    const count = (promise: object) => commitmentInWindow(promise as typeof write, ...week, sprint([]));
    expect([count({ ...write, archivedOn: key(17) }), count({ ...write, startsOn: key(17) })]).toEqual([3, 4]);
    expect(count({ ...write, scheduleDays: [1, 3, 5], archivedOn: key(16) })).toBe(1); // Monday only
    expect([count({ ...gym, archivedOn: key(16) }), count({ ...gym, archivedOn: key(18) }), count({ ...gym, archivedOn: key(14) })]).toEqual([2, 3, 0]);
  });

  it("does not need today once it is archived, also when it is weekly", () => {
    const due = (over: object) => isDueToday({ ...gym, ...over }, sprint([]), { kept: 0, target: 3 }, local(25, 9));
    expect([due({}), due({ archivedOn: key(25) }), due({ archivedOn: key(26) })]).toEqual([true, false, true]);
  });

  it("is asked for only on its own days", () => {
    const both = sprint([{ ...write, archivedOn: key(20) }, { ...read, startsOn: key(20) }]);
    expect([19, 20].map((d) => promisesOnDay(both, key(d)).map((p) => p.id))).toEqual([["write"], ["read"]]);
  });

  it("keeps the squares of the days before", () => {
    const days = promiseDays({ ...write, archivedOn: key(22) }, sprint([]), set(18, 20), local(18), 6, now, { logged: set(18, 19, 20) });
    expect(days.map((d) => d.state)).toEqual(["kept", "missed", "kept", "unknown", "off", "off"]);
  });

  it("was not kept since it was added, not since the experiment began", () => {
    expect(daysSinceKept(sprint([]), undefined, now, key(21))).toMatchObject({ days: 2, ever: false });
  });

  it("keeps its best streak, and added again it carries the streak on", () => {
    const old = { ...write, archivedOn: key(21) };
    const parts = [{ promise: old, sprint: sprint([]) }];
    const kept = new Map([["write", set(17, 18, 19, 20)], ["again", set(23)]]);
    expect(promiseStreak(old, parts, kept, now).best).toBe(4);
    const again = { ...write, id: "again", startsOn: key(23) };
    expect(promiseStreak(again, [...parts, { promise: again, sprint: sprint([]) }], kept, now)).toMatchObject({ current: 5 });
  });
});

describe("its record", () => {
  const old = { ...write, archivedOn: key(21) };
  const added = { ...read, startsOn: key(21) };
  const both = sprint([old, added]);
  const marks = [mark("write", 15), mark("write", 19), mark("read", 21)];
  const logs = [log(15), log(18), log(19), log(21)];
  const days = buildDays({ today: TODAY, sprints: [both], logs, marks, feelings: [], habitDays: [] });
  const on = (d: number) => days.find((day) => day.key === key(d))!.promises.map((p) => [p.id, p.state]);

  it("stays in Days, and nobody is asked about the other days", () => {
    expect([18, 19, 21].map(on)).toEqual([[["write", "missed"]], [["write", "kept"]], [["read", "kept"]]]);
  });

  it("stays in the week, and is gone from the one after", () => {
    expect(weekOf(days, key(20), TODAY).promises.map((p) => p.id)).toEqual(["write"]);
    expect(weekOf(days, key(27), TODAY).promises.map((p) => p.id)).toEqual(["read"]);
    expect(Object.keys(calculateWeeklySummary([], [both], [], now).prioritySummary)).toEqual(["read"]);
  });

  it("counts in the statistics until it left", () => {
    const stats = buildStatistics({ today: now, sprints: [both], logs, marks });
    expect(stats.promises.map(({ id, kept, target, archivedOn }) => [id, kept, target, archivedOn])).toEqual([["write", 2, 20, key(21)], ["read", 1, 3, null]]);
    expect(stats.current).toMatchObject({ kept: 3, target: 23 });
    const later = buildStatistics({ today: new Date(2027, 0, 20), sprints: [{ ...both, endDate: new Date("2027-02-01T10:00:00Z") }], logs, marks });
    expect(later.promises.map((p) => p.id)).toEqual(["read"]);
  });

  it("asks for the right number in the month, the year and the whole experiment", () => {
    expect(calculateMonthlySummary(logs, [both], marks as never, local(1), local(31), now).totalPromisesTarget).toBe(23);
    expect(buildYearRecord({ year: 2026, today: now, sprints: [both], logs, promiseLogs: marks }).total.target).toBe(23);
    const summary = calculateSprintSummary([], sprint([old, { ...gym, startsOn: key(18) }]), [], now);
    expect(summary.goalSummaries[0].promises.map((p) => p.target)).toEqual([20, 9]); // week by week, as in Statistics
  });

  it("does not stand in the way of a bet", () => {
    const record = experimentRecord(both, days, TODAY);
    expect(record.promises.map((p) => p.archivedOn)).toEqual([key(21), null]);
    expect(daysKept(record)).toBe(3); // 15 and 19 with the old one, 21 with the new one
  });

  it("is explained to the AI", () => {
    const text = buildAiExport({
      today: TODAY, experiments: [both], dailyLogs: logs, promiseLogs: marks, weeklyReviews: [], monthlyReviews: [], plans: [], yearlyReviews: [], feelings: [], habitDays: [],
    } as unknown as AiExportData);
    expect(text).toContain("archived, not owed from 2026-12-21 on");
    expect(text).toContain("added on 2026-12-21");
    expect(text).toContain("2026-12-18,Fri,yes,0,-,");
    expect(text).toContain("2026-12-21,Mon,yes,-,1,");
  });
});
