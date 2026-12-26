import { describe, expect, it } from "vitest";
import type { DailyLog, SprintWithDetails } from "@/lib/types";
import { readSettings, type DayRange } from "@/lib/user-settings";
import { generateAlerts } from "@/use-cases/alerts";
import { buildAiExport, type AiExportData } from "@/use-cases/ai-export";
import { daysAway } from "@/use-cases/away";
import { daysKept } from "@/use-cases/bet";
import { commitmentInWindow } from "@/use-cases/commitments";
import { promisesOnDay } from "@/use-cases/day";
import { buildDays, monthsOf } from "@/use-cases/days";
import { addRange, endRange, firstDayBack, isDayOff, openRanges } from "@/use-cases/days-off";
import { experimentRecord } from "@/use-cases/experiment-record";
import { calculateMonthlySummary } from "@/use-cases/monthly-summary";
import { keptTotal } from "@/use-cases/kept-total";
import { daysSinceKept, isOwedOn, promiseDays } from "@/use-cases/promise-days";
import { calculateSprintSummary } from "@/use-cases/sprint-summary";
import { buildStatistics } from "@/use-cases/statistics";
import { dayStreak, weekStreak } from "@/use-cases/streaks";
import { isDueToday, promiseWeeks, stripDays } from "@/use-cases/today";
import { weekOf } from "@/use-cases/week-review";
import { calculateWeeklySummary } from "@/use-cases/weekly-summary";
import { buildYearRecord } from "@/use-cases/year";

const TODAY = "2026-12-23"; // Wednesday
const now = new Date(2026, 11, 23, 9, 30);
const key = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;
const at = (d: number) => new Date(`${key(d)}T10:00:00Z`);
const local = (d: number) => new Date(2026, 11, d);
const off = (from: number, to: number) => [{ from: key(from), to: key(to) }];
const set = (...days: number[]) => new Set(days.map(key));

const write = { id: "write", text: "Write", type: "daily", kind: "do", scheduleDays: [0, 1, 2, 3, 4, 5, 6] };
const phone = { ...write, id: "phone", text: "No phone", kind: "avoid" };
const gym = { id: "gym", text: "Gym", type: "weekly", kind: "do", weeklyTarget: 3 };
/** Runs from Tuesday, December 1, to Thursday, December 31. */
const sprint = (daysOff: { from: string; to: string }[], promises: object[] = [write]) => ({
  id: "s", name: "Try", active: true, startDate: at(1), endDate: at(31), daysOff,
  goals: [{ id: "g", goalId: "y", goalText: "Goal", promises }],
}) as unknown as SprintWithDetails;
const log = (d: number, over: Partial<DailyLog> = {}) => ({ id: key(d), date: at(d), energy: null, ...over }) as DailyLog;
const mark = (promiseId: string, d: number, completed = true) => ({ promiseId, date: at(d), completed });

describe("choosing days off", () => {
  const range = (from: number, to: number) => ({ from: key(from), to: key(to) });

  it("starts today at the earliest, so a miss cannot be taken back", () => {
    expect(addRange([], range(23, 23), TODAY)).toEqual({ daysOff: [range(23, 23)] });
    expect(addRange([], range(22, 25), TODAY)).toHaveProperty("problem");
    expect(addRange([], range(25, 24), TODAY)).toHaveProperty("problem");
  });

  it("allows sixty days and not one more", () => {
    expect(addRange([], { from: TODAY, to: "2027-02-20" }, TODAY)).toHaveProperty("daysOff");
    expect(addRange([], { from: TODAY, to: "2027-02-21" }, TODAY)).toHaveProperty("problem");
  });

  it("refuses a day that is off already, and takes the one after it", () => {
    const some = [range(25, 27)];
    for (const [from, to] of [[27, 28], [24, 25], [26, 26], [24, 30]]) expect(addRange(some, range(from, to), TODAY)).toHaveProperty("problem");
    expect(addRange(some, range(28, 29), TODAY)).toEqual({ daysOff: [range(25, 27), range(28, 29)] });
    expect(addRange(some, range(24, 24), TODAY)).toEqual({ daysOff: [range(24, 24), range(25, 27)] });
  });

  it("ends a running range with yesterday, and removes one that did not begin before today", () => {
    expect(endRange([range(20, 28)], key(20), TODAY)).toEqual({ daysOff: [range(20, 22)] });
    expect(endRange([range(23, 28)], key(23), TODAY)).toEqual({ daysOff: [] });
    expect(endRange([range(25, 28)], key(25), TODAY)).toEqual({ daysOff: [] });
  });

  it("never changes one that is over, not even when it ended yesterday", () => {
    expect(endRange([range(20, 22)], key(20), TODAY)).toHaveProperty("problem");
    expect(endRange([], key(20), TODAY)).toHaveProperty("problem");
  });

  it("knows the first day back, also over two ranges in a row", () => {
    expect(firstDayBack([range(20, 24), range(25, 31)], TODAY)).toBe("2027-01-01");
    expect(firstDayBack([], TODAY)).toBe(TODAY);
    expect(openRanges([range(28, 29), range(1, 22), range(20, 23)], TODAY)).toEqual([range(20, 23), range(28, 29)]);
    expect([22, 23, 25, 26].map((d) => isDayOff([range(23, 25)], key(d)))).toEqual([false, true, true, false]);
  });

  it("reads a broken list as none, and keeps the other settings", () => {
    for (const broken of [[{ from: "2026-02-30", to: "2026-03-01" }], [{ from: key(5), to: key(4) }], "x", [{ from: key(5) }]]) {
      expect(readSettings({ dayStartsAt: 4, daysOff: broken })).toMatchObject({ dayStartsAt: 4, daysOff: [] });
    }
    expect(readSettings({ daysOff: off(5, 6) }).daysOff).toEqual(off(5, 6));
  });
});

describe("what is owed", () => {
  const week = [local(14), local(20)] as const; // Monday to Sunday

  it("leaves days off out of a daily promise, inside and at the edges of a week", () => {
    const owed = (from: number, to: number, promise: object = write) => commitmentInWindow(promise as typeof write, ...week, sprint(off(from, to)));
    expect([owed(16, 17), owed(10, 15), owed(20, 25), owed(14, 20), owed(21, 25)]).toEqual([5, 5, 6, 0, 7]);
    expect(owed(16, 17, { ...write, scheduleDays: [1, 3, 5] })).toBe(2); // Wednesday is off
  });

  it("asks for a weekly promise at most as often as days are left", () => {
    const owed = (from: number, to: number) => commitmentInWindow(gym, ...week, sprint(off(from, to)));
    expect([owed(16, 17), owed(14, 18), owed(14, 20)]).toEqual([3, 2, 0]);
    expect(keptTotal([{ promise: gym, sprint: sprint(off(12, 22)) }], new Map(), local(7), local(27)).target).toBe(3 + 0 + 3);
  });

  it("is not owed on a day off, and still is on the last day of the experiment at 09:30", () => {
    expect(isOwedOn(write, sprint(off(23, 23)), now)).toBe(false);
    expect(isOwedOn(write, sprint(off(24, 30)), new Date(2026, 11, 31, 9, 30))).toBe(true);
    expect(isOwedOn(write, sprint(off(31, 31)), new Date(2026, 11, 31, 9, 30))).toBe(false);
  });

  it("does not need today for a weekly promise on a day off, and counts only the days that are left", () => {
    const due = (daysOff: ReturnType<typeof off>) => isDueToday(gym, sprint(daysOff), { kept: 0, target: 3 }, now);
    expect(due([])).toBe(false); // five days left
    expect(due(off(26, 27))).toBe(true); // three days left
    expect(due(off(23, 23))).toBe(false);
  });

  it("asks for no promise on a day off, so finishing it says nothing about what to avoid", () => {
    expect(promisesOnDay(sprint(off(23, 23), [write, phone, gym]), key(23))).toEqual([]);
    expect(promisesOnDay(sprint(off(24, 24), [write, phone, gym]), key(23))).toHaveLength(3);
  });
});

describe("the record of a promise", () => {
  it("is off on days off, unless it was kept", () => {
    const days = promiseDays(write, sprint(off(18, 20)), set(17, 19), local(17), 6, now, { logged: set(17, 18, 19, 21) });
    expect(days.map((d) => d.state)).toEqual(["kept", "off", "kept", "off", "missed", "unknown"]);
  });

  it("counts how many days since it was kept were off", () => {
    expect(daysSinceKept(sprint(off(13, 22)), set(12), now)).toEqual({ days: 11, off: 10, ever: true });
  });

  it("has a smaller target in weeks with days off", () => {
    expect(promiseWeeks([{ promise: write, sprint: sprint(off(12, 22)) }], sprint(off(12, 22)), new Map(), now).map((w) => w.target)).toEqual([6, 5, 0, 5]);
  });
});

describe("streaks", () => {
  const parts = (daysOff: ReturnType<typeof off>, promise: object = write) => [{ promise: promise as typeof write, sprint: sprint(daysOff) }];

  it("lasts through ten days off", () => {
    const kept = new Map([["write", set(9, 10, 11, 12, 23)]]);
    expect(dayStreak(parts(off(13, 22)), kept, now)).toMatchObject({ before: 4, current: 5 });
    expect(dayStreak(parts([]), kept, now)).toMatchObject({ before: 0, current: 1 });
  });

  it("ends after a real miss right before or after them", () => {
    expect(dayStreak(parts(off(13, 21)), new Map([["write", set(10, 11, 12)]]), now).before).toBe(0);
    expect(dayStreak(parts(off(13, 22)), new Map([["write", set(9, 10, 11)]]), now).before).toBe(0);
  });

  it("goes on when a promise is kept on a day off", () => {
    expect(dayStreak(parts(off(13, 22)), new Map([["write", set(12, 15)]]), now).before).toBe(2);
  });

  it("does not count a week off, and does not end with two of them", () => {
    const kept = new Map([["gym", set(1, 2, 3, 21, 22, 23)]]); // the first week and this one
    expect(weekStreak(parts(off(7, 20), gym), kept, now)).toMatchObject({ before: 1, current: 2 });
    expect(weekStreak(parts([], gym), kept, now)).toMatchObject({ before: 0, current: 1 });
  });
});

describe("every screen that counts days", () => {
  const input = { today: TODAY, logs: [], marks: [], feelings: [], habitDays: [] };

  it("shows days off as such, apart from days nobody wrote about", () => {
    const [month] = monthsOf(buildDays({ ...input, sprints: [sprint(off(10, 21))] }), TODAY);
    expect(month.rows.map((row) => (row.type === "day" ? row.day.key : [row.from, row.to, row.off]))).toEqual([
      key(23), [key(22), key(22), false], [key(10), key(21), true], [key(1), key(9), false],
    ]);
  });

  it("shows only what was kept on a day off", () => {
    const days = buildDays({ ...input, sprints: [sprint(off(20, 21), [write, phone, gym])], logs: [log(20), log(21)], marks: [mark("write", 20)] });
    expect([20, 21].map((d) => days.find((day) => day.key === key(d))!.promises.map((p) => [p.id, p.state]))).toEqual([[["write", "kept"]], []]);
  });

  it("does not ask about them on the way back", () => {
    expect(daysAway([log(12)], [sprint(off(13, 22))], now)).toEqual([]);
    expect(daysAway([log(12)], [sprint(off(13, 20))], now)).toEqual([key(21), key(22)]);
  });

  it("has nothing due on them in the strip of the last days", () => {
    const strip = stripDays(3, [], [], now, [{ promise: write, sprint: sprint(off(22, 22)) }]);
    expect(strip.map(({ due, off: isOff }) => [due, isOff])).toEqual([[1, undefined], [0, true], [1, undefined]]);
  });

  it("asks for less in the statistics, and has no gap there", () => {
    const stats = buildStatistics({ today: now, sprints: [sprint(off(13, 22))], logs: [], marks: Array.from({ length: 12 }, (_, i) => mark("write", i + 1)) });
    expect(stats.current).toEqual({ kept: 12, target: 13, percent: 92 });
    expect(stats.gaps).toEqual([]);
    expect(stats.promises[0].notRecorded).toBe(0);
  });

  it("ends a gap where the days off begin", () => {
    const { gaps } = buildStatistics({ today: now, sprints: [sprint(off(13, 21))], logs: [], marks: Array.from({ length: 11 }, (_, i) => mark("write", i + 1)) });
    expect(gaps).toEqual([{ from: key(22), to: key(22), days: 1 }, { from: key(12), to: key(12), days: 1 }]);
  });

  it("asks for less in the week, the month and the whole experiment", () => {
    const rest = sprint(off(14, 22));
    const week = calculateWeeklySummary([], [rest], [], now);
    expect(week.totalPromisesTarget).toBe(5);
    const month = calculateMonthlySummary([log(12), log(13), log(23)], [rest], [], local(1), local(31), now);
    expect(month).toMatchObject({ totalPromisesTarget: 14, daysToLog: 14, daysLogged: 3, longestStreak: 3 });
    expect(month.calendarData[14]).toMatchObject({ off: true, committed: 0 });
    expect(calculateSprintSummary([log(15)], rest, [], now)).toMatchObject({ totalPromisesTarget: 22, elapsedDays: 23, daysToLog: 15 });
  });

  it("never warns about a week off", () => {
    const summary = calculateWeeklySummary([], [sprint(off(21, 27), [write, phone, gym])], [], now);
    expect(generateAlerts([], summary, 0)).toEqual([]);
    expect(generateAlerts([], calculateWeeklySummary([], [sprint([])], [], now))).not.toEqual([]);
  });

  it("measures the days written in a week against the days that were on", () => {
    const days = buildDays({ ...input, sprints: [sprint(off(14, 17))], logs: [log(15), log(18)] });
    expect(weekOf(days, key(20), TODAY, off(14, 17))).toMatchObject({ daysLogged: 2, daysToLog: 4 });
    expect(weekOf(days, key(20), TODAY)).toMatchObject({ daysToLog: 7 });
  });

  it("does not miss a day of the year, and counts what was kept anyway", () => {
    const { days, total } = buildYearRecord({ year: 2026, today: now, sprints: [sprint(off(13, 22))], logs: [log(15)], promiseLogs: [mark("write", 15)] });
    const day = (d: number) => days.find((other) => other.key === key(d))!;
    expect(day(14).state).toBe("outside");
    expect(day(12).state).toBe("missed");
    expect(day(15)).toMatchObject({ state: "logged", ratio: 1 });
    expect(total.target).toBe(13);
  });

  it("counts a day off towards a bet only when everything was kept on it anyway", () => {
    const rest = sprint(off(20, 21), [write, gym]);
    const record = experimentRecord(rest, buildDays({ ...input, sprints: [rest], marks: [mark("write", 19), mark("write", 20)] }), TODAY);
    expect(record.promises[0].days.slice(18, 21).map((d) => d.state)).toEqual(["kept", "kept", "off"]);
    expect(record.promises[0]).toMatchObject({ kept: 2, unknown: 19 }); // 23 days so far: 2 kept, 1 off, and today still open
    expect(daysKept(record)).toBe(2);
  });

  it("tells the AI which days they were", () => {
    const data = {
      today: TODAY, experiments: [sprint(off(20, 21), [write, phone])], dailyLogs: [log(20)], weeklyReviews: [], monthlyReviews: [], plans: [], yearlyReviews: [], feelings: [], habitDays: [],
      promiseLogs: [mark("write", 20, false), mark("phone", 20, false), mark("write", 21)],
    } as unknown as AiExportData;
    const text = buildAiExport(data);
    expect(text).toContain("Days off, on which I owed nothing: 2026-12-20 to 2026-12-21.");
    expect(text).toContain("2026-12-20,Sun,yes,-,0,"); // it happened, and that stays true
    expect(text).toContain("2026-12-21,Mon,no,1,-,");
    expect(buildAiExport({ ...data, experiments: [sprint([])] })).not.toContain("Days off");
  });
});

describe('the name of a vacation', () => {
  it('stays with it, also when it is cut short', () => {
    const added = addRange([], { from: '2026-12-24', to: '2026-12-31', name: 'Christmas' }, '2026-12-23');
    expect(added).toEqual({ daysOff: [{ from: '2026-12-24', to: '2026-12-31', name: 'Christmas' }] });
    expect(endRange((added as { daysOff: DayRange[] }).daysOff, '2026-12-24', '2026-12-27')).toEqual({
      daysOff: [{ from: '2026-12-24', to: '2026-12-26', name: 'Christmas' }],
    });
  });

  it('is left out when there is none', () => {
    expect(addRange([], { from: '2026-12-24', to: '2026-12-24', name: '' }, '2026-12-23')).toEqual({ daysOff: [{ from: '2026-12-24', to: '2026-12-24' }] });
  });
});
