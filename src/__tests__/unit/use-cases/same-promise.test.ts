import { describe, expect, it } from "vitest";
import type { DailyLog, SprintWithDetails } from "@/lib/types";
import { buildAiExport, type AiExportData } from "@/use-cases/ai-export";
import { buildDays } from "@/use-cases/days";
import { countedTotals, experimentRecord } from "@/use-cases/experiment-record";
import { withMark, type PromiseCardData } from "@/components/today/promise-card";
import { keptTotal } from "@/use-cases/kept-total";
import { calculateMonthlySummary } from "@/use-cases/monthly-summary";
import { keptDays, type PromiseMark } from "@/use-cases/promise-days";
import { askedOnDay, sprintsOnDay } from "@/use-cases/day";
import { keptOf, keptOnDay, marksWithin, owedTogether, samePromises } from "@/use-cases/streaks";
import { calculateSprintSummary } from "@/use-cases/sprint-summary";
import { buildStatistics } from "@/use-cases/statistics";
import { promiseWeeks, standsToday, stripDays } from "@/use-cases/today";
import { weekOf } from "@/use-cases/week-review";
import { calculateWeekTotal, sprintsOfWeek } from "@/use-cases/week-total";
import { buildYearRecord } from "@/use-cases/year";

const key = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;
const at = (d: number) => new Date(`${key(d)}T10:00:00Z`);
const local = (d: number, hour = 0) => new Date(2026, 11, d, hour);
const TODAY = key(20); // Sunday
const now = local(20, 21);
const WEEK = Array.from({ length: 7 }, (_, i) => key(14 + i));

const write = (id: string, over: object = {}) => ({ id, seriesId: "write", text: "Write", type: "daily", kind: "do", scheduleDays: null, ...over });
const gym = (id: string, over: object = {}) => ({ id, seriesId: "gym", text: "Gym", type: "weekly", kind: "do", weeklyTarget: 3, ...over });
const experiment = (id: string, from: number, to: number, promises: object[], active = false) => ({
  id, name: id, active, startDate: at(from), endDate: at(to),
  goals: [{ id: `goal-${id}`, goalId: "y", goalText: "Goal", promises }],
}) as unknown as SprintWithDetails;
const mark = (promiseId: string, d: number, completed = true) => ({ promiseId, date: at(d), completed });
const marksOf = (days: Record<string, number[]>) => Object.entries(days).flatMap(([id, list]) => list.map((d) => mark(id, d)));
const log = (d: number) => ({ id: key(d), date: at(d), energy: null }) as DailyLog;
const partsOf = (...sprints: SprintWithDetails[]) =>
  sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises.map((promise) => ({ promise, sprint }))));

/** Ended on Wednesday, December 16, after that day was written, and continued on the same day. */
const old = experiment("old", 1, 16, [write("w1"), gym("g1")]);
const next = experiment("next", 16, 31, [write("w2"), gym("g2", { text: " gym" })], true);
const sprints = [next, old];
const marks = marksOf({ w1: [14, 15, 16], g1: [14, 15], w2: [17, 18, 19, 20], g2: [18] });
const logs = [14, 15, 16, 17, 18, 19, 20].map(log);
const days = buildDays({ today: TODAY, sprints, logs, marks, feelings: [], habitDays: [] });

describe("a promise that goes on in a new experiment on the same day", () => {
  it("is owed once on the day they share, and three times in the week when it says three times a week", () => {
    expect(keptTotal(partsOf(...sprints), keptDays(marks), local(14), local(20))).toMatchObject({ kept: 10, target: 10 });
  });

  it("is on that day once in Days, and one row in the week", () => {
    expect(days.find((day) => day.key === key(16))!.promises.map((p) => [p.text.trim().toLowerCase(), p.state])).toEqual([["write", "kept"], ["gym", "open"]]);
    const week = weekOf(days, TODAY, TODAY);
    expect(week.promises.map((p) => p.days.filter((day) => day.state === "kept").length)).toEqual([7, 3]);
  });

  it("is one square in the last days", () => {
    expect(stripDays(5, logs, marks, now, partsOf(...sprints)).map((day) => [day.kept, day.due])).toEqual([[1, 1], [1, 1], [2, 2], [1, 1], [1, 1]]);
  });

  it("is one row in the statistics, and the rows agree with the total", () => {
    const stats = buildStatistics({ today: now, sprints, logs, marks });
    expect(stats.promises.map((p) => [p.id, p.kept, p.target, p.experiment])).toEqual([["w2", 7, 20, "next"], ["g2", 3, 9, "next"]]);
    expect(stats.current).toMatchObject({ kept: 10, target: 29 });
    expect(stats.promises[0].days.slice(-7).map((day) => day.state)).toEqual(Array(7).fill("kept"));
  });

  it("is asked for once in the month, under the goal it has now", () => {
    const month = calculateMonthlySummary(logs, sprints, marks as never, local(1), local(31), now);
    expect([month.totalPromisesKept, month.totalPromisesTarget]).toEqual([10, 29]);
    expect(month.goalsRatio).toBeCloseTo(10 / 29);
    expect(month.calendarData[15]).toMatchObject({ kept: 1, committed: 1, ratio: 1 });
  });

  it("is asked for once in the year", () => {
    const year = buildYearRecord({ year: 2026, today: now, sprints, logs, promiseLogs: marks });
    expect(year.total).toMatchObject({ kept: 10, target: 29 });
    expect(year.byGoal.y).toMatchObject({ kept: 10, target: 29 });
    expect(year.days.find((day) => day.key === key(16))!.ratio).toBe(1);
  });

  it("is one row on the week page, and nothing is at risk", () => {
    const total = calculateWeekTotal(logs, sprintsOfWeek(sprints, WEEK), marks as never, now)!;
    expect(Object.values(total.prioritySummary).map((p) => [p.promiseId, p.actual, p.target])).toEqual([["w2", 7, 7], ["g2", 3, 3]]);
    expect(total.goalSummaries.map((g) => [g.goalId, g.totalKept, g.totalTarget])).toEqual([["goal-next", 10, 10]]);
    expect(total).toMatchObject({ totalPromisesKept: 10, totalPromisesTarget: 10, promisesAtRisk: 0 });
  });

  it("was kept on its last day in the old experiment too, whichever of the two was tapped", () => {
    const later = buildDays({ today: TODAY, sprints, logs, marks: marksOf({ g1: [16], w2: [16] }), feelings: [], habitDays: [] });
    expect(experimentRecord(old, later, TODAY).promises[0].days.at(-1)).toMatchObject({ key: key(16), state: "kept" });
    expect(experimentRecord(next, later, TODAY).promises[0].days[0]).toMatchObject({ key: key(16), state: "kept" });
  });

  it("is not a miss for the AI on the day they share", () => {
    const text = buildAiExport({
      today: TODAY, experiments: sprints, dailyLogs: logs, promiseLogs: marks, weeklyReviews: [], monthlyReviews: [], plans: [], yearlyReviews: [], feelings: [], habitDays: [],
    } as unknown as AiExportData);
    expect(text).toContain("2026-12-16,Wed,yes,1,-,-,,");
  });
});

describe("a promise that goes on with another target", () => {
  const week = (first: number, second: number) => {
    const both = [experiment("old", 1, 16, [gym("g1", { weeklyTarget: first })]), experiment("next", 17, 31, [gym("g2", { weeklyTarget: second })], true)];
    return keptTotal(partsOf(...both), keptDays(marksOf({ g1: [14, 15, 16], g2: [18] })), local(14), local(20));
  };

  it("follows the new target in the week of the change, and what was kept stays kept", () => {
    expect(week(3, 4)).toMatchObject({ kept: 4, target: 4 });
    expect(week(4, 3)).toMatchObject({ kept: 3, target: 3 });
  });

  it("follows the old one in the weeks before", () => {
    const both = [experiment("old", 1, 13, [gym("g1")]), experiment("next", 14, 31, [gym("g2", { weeklyTarget: 5 })], true)];
    expect(keptTotal(partsOf(...both), new Map(), local(7), local(20)).target).toBe(3 + 5);
  });

  it("never asks for more days than there were", () => {
    // Only Friday, which they share, and Saturday
    const both = [experiment("old", 18, 18, [gym("g1")]), experiment("next", 18, 19, [gym("g2")], true)];
    expect(keptTotal(partsOf(...both), new Map(), local(14), local(20)).target).toBe(2);
  });

  it("keeps a day that was kept with more minutes than are asked for now", () => {
    const both = [experiment("old", 1, 16, [write("w1", { target: 30, unit: "minutes" })]), experiment("next", 16, 31, [write("w2", { target: 20, unit: "minutes" })], true)];
    expect(keptTotal(partsOf(...both), keptDays(marksOf({ w1: [14, 15, 16], w2: [17] })), local(14), local(17))).toMatchObject({ kept: 4, target: 4 });
  });
});

describe("what makes it the same promise", () => {
  const count = (first: object, second: object) =>
    keptTotal(partsOf(experiment("old", 1, 16, [first]), experiment("next", 16, 31, [second])), new Map(), local(14), local(20)).target;

  it("is what the person chose to continue, whatever its words say", () => {
    expect(count(write("a", { seriesId: null }), write("b", { seriesId: "a", text: "Write more" }))).toBe(7);
  });

  it("is not made by the same words alone, nor kept by another kind of promise", () => {
    expect(count(write("a", { seriesId: null }), write("b", { seriesId: null }))).toBe(8);
    expect(count(write("a"), write("b", { kind: "avoid" }))).toBe(8);
    expect(count(gym("a"), write("b", { seriesId: "gym" }))).toBe(8);
  });
});

describe("something to avoid that goes on", () => {
  const no = (id: string) => write(id, { text: "Phone in bed", kind: "avoid" });
  const both = [experiment("next", 16, 31, [no("n2")], true), experiment("old", 1, 16, [no("n1")])];

  it("happened on the shared day when one of the two says so", () => {
    for (const said of [[mark("n1", 16, false), mark("n2", 16)], [mark("n1", 16), mark("n2", 16, false)]]) {
      const on16 = buildDays({ today: TODAY, sprints: both, logs, marks: said, feelings: [], habitDays: [] }).find((day) => day.key === key(16))!;
      expect(on16.promises.map((p) => p.state)).toEqual(["missed"]);
      expect(stripDays(5, logs, said, now, partsOf(...both))[0]).toMatchObject({ kept: 0, due: 1 });
      expect(buildStatistics({ today: now, sprints: both, logs, marks: said }).current).toMatchObject({ kept: 0 });
    }
  });
});

describe("the card on Today of a promise that went on", () => {
  const parts = partsOf(...sprints);
  const stands = (id: string, said: PromiseMark[], d: number) =>
    standsToday(parts.find(({ promise }) => promise.id === id)!, parts, said, new Set(["w2", "g2"]), local(d, 21));

  it("does not ask again for what was kept earlier today", () => {
    expect(stands("w2", marks, 16)).toMatchObject({ earlier: "kept", owedToday: false, dueToday: false, week: { kept: 7, target: 7 } });
    expect(stands("w2", marksOf({ g1: [16] }), 16)).toMatchObject({ earlier: undefined, owedToday: true, dueToday: true });
    expect(stands("w2", marks, 17)).toMatchObject({ earlier: undefined, owedToday: true });
  });

  it("knows what was kept this week before it went on", () => {
    expect(stands("g2", marksOf({ g1: [14, 15] }), 20)).toMatchObject({ week: { kept: 2, target: 3 }, dueToday: true, lastKept: { days: 5, ever: true } });
    expect(stands("g2", marks, 20)).toMatchObject({ week: { kept: 3, target: 3 }, dueToday: false });
    expect(promiseWeeks(partsOf(old, next).filter(({ promise }) => promise.type === "weekly"), next, keptDays(marks), now)).toMatchObject([{ kept: 3, target: 3 }]);
  });

  it("does not look back further than the week in which it went on", () => {
    expect(stands("w2", marksOf({ w1: [10] }), 18).lastKept).toMatchObject({ days: 2, ever: false });
  });
});

describe("parts that begin on the same day", () => {
  it("puts the one that goes on last, whichever way the experiments are listed", () => {
    const short = experiment("short", 16, 16, [gym("g1", { weeklyTarget: 1 })]);
    const long = experiment("long", 16, 31, [gym("g2", { weeklyTarget: 4 })], true);
    for (const list of [[short, long], [long, short]]) {
      expect(samePromises(partsOf(...list))[0].map(({ promise }) => promise.id)).toEqual(["g1", "g2"]);
      expect(owedTogether(samePromises(partsOf(...list))[0], local(14), local(20))).toBe(4);
    }
    expect(askedOnDay(sprintsOnDay([short, long], key(16)), key(16), [])).toMatchObject([{ id: "g2", also: [] }]);
  });

  it("puts one that was archived on its first day before the one that was added again", () => {
    const once = experiment("once", 16, 31, [write("again"), write("gone", { archivedOn: key(17) })]);
    expect(samePromises(partsOf(once))[0].map(({ promise }) => promise.id)).toEqual(["gone", "again"]);
  });

  it("never asks for more in a week than its parts did", () => {
    const less = experiment("less", 1, 18, [gym("g1", { weeklyTarget: 1 })]);
    const more = experiment("more", 19, 31, [gym("g2", { weeklyTarget: 5 })], true);
    expect(owedTogether(samePromises(partsOf(more, less))[0], local(14), local(20))).toBe(3);
  });
});

describe("the day two experiments share, on the other pages", () => {
  it("counts for the newer one in its numbers, as on its own page", () => {
    const own = partsOf(next);
    const its = marksWithin(own, partsOf(...sprints), marks);
    // Writing on the 16th was marked in the old one. Its days before that are not part of the new one.
    expect(its.filter((m) => m.promiseId === "w2").map((m) => m.date.getUTCDate()).sort()).toEqual([16, 17, 18, 19, 20]);
    const summary = calculateSprintSummary([], next, its as never, now);
    const row = experimentRecord(next, days, TODAY).promises.find((p) => p.id === "w2")!;
    expect(summary.goalSummaries[0].promises.find((p) => p.promiseId === "w2")!.actual).toBe(row.kept);
  });

  it("shows a promise that both have as kept once in the day by day list", () => {
    const both = keptOnDay(partsOf(...sprints), marksOf({ w1: [16], w2: [16], unknown: [16] }));
    expect([both(key(16)), both(key(15))]).toEqual([2, 0]);
  });

  it("gives a miss to the newer one only, in the export", () => {
    const data = { today: TODAY, experiments: sprints, dailyLogs: logs, promiseLogs: marksOf({ w1: [15] }), weeklyReviews: [], monthlyReviews: [], plans: [], yearlyReviews: [], feelings: [], habitDays: [] };
    const line = buildAiExport(data as unknown as AiExportData).split("\n").find((text) => text.startsWith(`${key(16)},`))!;
    expect(line).toMatch(/^2026-12-16,Wed,yes,-,-,0,,/);
  });

  it("tells the AI which columns are one promise, so that it does not go by their words", () => {
    const data = { today: TODAY, experiments: sprints, dailyLogs: logs, promiseLogs: marks, weeklyReviews: [], monthlyReviews: [], plans: [], yearlyReviews: [], feelings: [], habitDays: [] };
    expect(buildAiExport(data as unknown as AiExportData)).toContain("one promise that went on: P1 and P3; P2 and P4.");
  });

  it("knows an answer that was given on another weekday than the old one asked for", () => {
    const mondays = experiment("mondays", 1, 16, [write("w1", { scheduleDays: [1] }), write("p1", { text: "Phone", kind: "avoid", scheduleDays: [1] })]);
    const daily = experiment("daily", 16, 31, [write("w2"), write("p2", { text: "Phone", kind: "avoid" })], true);
    const asked = askedOnDay([daily, mondays], key(16), [{ promiseId: "w1", completed: true }, { promiseId: "p1", completed: false }]);
    expect(asked.map((p) => p.id)).toEqual(["w1", "p1"]);
    // Without a part that is due it is not asked about, as before
    expect(askedOnDay([mondays], key(16), [{ promiseId: "w1", completed: true }])).toEqual([]);
  });

  it("says once in the export that it happened, also when the other one was saved as clean", () => {
    const phone = [experiment("b", 16, 31, [write("p2", { kind: "avoid" })], true), experiment("a", 1, 16, [write("p1", { kind: "avoid" })])];
    const data = { today: TODAY, experiments: phone, dailyLogs: logs, promiseLogs: [mark("p1", 16, false), mark("p2", 16)], weeklyReviews: [], monthlyReviews: [], plans: [], yearlyReviews: [], feelings: [], habitDays: [] };
    expect(buildAiExport(data as unknown as AiExportData)).toContain("2026-12-16,Wed,yes,0,-,");
  });

  it("goes back to clean on Today when a slip that both have is taken back", () => {
    const card = { kind: "avoid", earlier: "broken", keptToday: false, brokenToday: true, unitsThisWeek: 2, weeklyTarget: 7, days: [], week: [], weeks: [], streak: { before: 0, current: 0, best: 0, unit: "day" } } as unknown as PromiseCardData;
    expect(withMark(card, key(16), "none")).toMatchObject({ earlier: "kept", unitsThisWeek: 3 });
    expect(withMark({ ...card, earlier: "kept", brokenToday: false }, key(16), "broken")).toMatchObject({ earlier: "broken", unitsThisWeek: 1 });
  });

  it("does not show something as avoided when it happened before it went on", () => {
    const parts = partsOf(experiment("b", 16, 31, [write("p2", { kind: "avoid" })], true), experiment("a", 1, 16, [write("p1", { kind: "avoid" })]));
    expect(keptOf(parts, [mark("p1", 16, false), mark("p2", 16)]).get("p2")?.has(key(16))).toBe(false);
  });
});

describe("a promise that was archived and added again in the same experiment", () => {
  it("keeps what was counted before, also when it is not counted any more or in something else", () => {
    const amounts = [{ promiseId: "a", amount: 60 }, { promiseId: "a", amount: 40 }, { promiseId: "b", amount: 15 }];
    const totals = (again: object) => countedTotals(experiment("once", 1, 31, [
      write("a", { target: 20, unit: "minutes", archivedOn: key(10) }), write("b", { startsOn: key(12), ...again }),
    ]), amounts);
    expect(totals({ target: 20, unit: "minutes" })).toEqual({ b: "115 minutes" });
    expect(totals({ target: 5, unit: "pages" })).toEqual({ b: "15 pages and 100 minutes" });
    expect(totals({ target: null, unit: null })).toEqual({ b: "100 minutes" });
  });

  const once = experiment("e", 14, 31, [gym("first", { archivedOn: key(16) }), gym("again", { startsOn: key(16) })], true);

  it("is one row in the numbers and in the record of the experiment", () => {
    const done = marksOf({ first: [14], again: [16, 17] });
    const summary = calculateSprintSummary([], once, done as never, local(20));
    expect(summary.goalSummaries[0].promises.map((p) => [p.promiseId, p.actual, p.target])).toEqual([["again", 3, 9]]);
    const record = experimentRecord(once, buildDays({ today: TODAY, sprints: [once], logs, marks: done, feelings: [], habitDays: [] }), TODAY);
    expect(record.promises.map((p) => [p.id, p.kept, p.archivedOn])).toEqual([["again", 3, null]]);
  });
});
