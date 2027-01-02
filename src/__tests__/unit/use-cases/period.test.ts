import { describe, expect, it } from "vitest";
import type { DailyLog, SprintWithDetails } from "@/lib/types";
import { buildDays, ringOf, weeksOf, type DayRecord } from "@/use-cases/days";
import { buildMonth, buildWeek, monthAround, weekAround } from "@/use-cases/period";

const TODAY = "2026-12-23"; // Wednesday
const at = (d: number) => new Date(`2026-12-${String(d).padStart(2, "0")}T10:00:00Z`);
const promise = (id: string, over: object = {}) => ({ id, text: id, type: "daily", kind: "do", scheduleDays: null, ...over });
const sprint = {
  id: "s", name: "s", active: true, startDate: at(14), endDate: at(31),
  goals: [{ id: "g", goalId: "y", goalText: "Goal", promises: [
    promise("read"), promise("gym", { type: "weekly", weeklyTarget: 2 }), promise("phone", { kind: "avoid" }),
  ] }],
} as unknown as SprintWithDetails;
const mark = (promiseId: string, d: number, completed = true) => ({ promiseId, date: at(d), completed });
const marks = [mark("read", 14), mark("read", 15), mark("gym", 15), mark("read", 21), mark("read", 22), mark("phone", 21), mark("phone", 22, false)];
const log = (d: number, over: object = {}) => ({ id: `l${d}`, date: at(d), energy: null, ...over }) as DailyLog;
const records = buildDays({ today: TODAY, sprints: [sprint], logs: [log(21, { energy: 4, win: "Slept well" }), log(22, { energy: 1 })], marks, feelings: [], habitDays: [] });
const input = { records, sprints: [sprint], marks, today: TODAY };
const day = (key: string) => records.find((one) => one.key === key)!;

describe("the ring of a day", () => {
  it("counts a weekly promise only when it was kept, and something to avoid once there is an answer", () => {
    expect(ringOf(day("2026-12-15"))).toEqual({ kept: 2, due: 2 });
    expect(ringOf(day("2026-12-21"))).toEqual({ kept: 2, due: 2 });
    expect(ringOf(day("2026-12-22"))).toEqual({ kept: 1, due: 2 });
    expect(ringOf(day("2026-12-16"))).toEqual({ kept: 0, due: 1 });
    expect(ringOf(day(TODAY))).toEqual({ kept: 0, due: 1 });
  });
});

describe("a week", () => {
  const week = buildWeek(input, "2026-12-21");

  it("has seven days, and a row for each promise", () => {
    expect(week.days.map(({ key }) => key)).toEqual([21, 22, 23, 24, 25, 26, 27].map((d) => `2026-12-${d}`));
    expect(week.days.map(({ record }) => Boolean(record))).toEqual([true, true, true, false, false, false, false]);
    expect(week.promises.map(({ id, kept, target }) => [id, kept, target])).toEqual([["read", 2, 3], ["gym", 0, 2], ["phone", 1, 3]]);
    expect(week.promises[0].cells.map(({ state }) => state)).toEqual(["kept", "kept", "open", "future", "future", "future", "future"]);
    expect(week.promises[2].cells[1].state).toBe("missed");
  });

  it("knows the energy, the wins and the days in a row, which today does not end", () => {
    expect(week).toMatchObject({ energy: 2.5, bestRun: 2, wins: [{ key: "2026-12-21", win: "Slept well" }], total: { kept: 3, target: 8 } });
  });

  it("owes nothing yet for the days still to come", () => {
    const first = buildWeek({ ...input, today: "2026-12-21" }, "2026-12-21");
    expect(first.promises.find(({ id }) => id === "read")).toMatchObject({ kept: 1, target: 1, percent: 100 });
    expect(buildWeek(input, "2026-12-14").promises.find(({ id }) => id === "read")).toMatchObject({ target: 7 });
  });

  it("ends a row of days at a day on which nothing was kept", () => {
    expect(buildWeek(input, "2026-12-14").bestRun).toBe(2);
  });

  it("is empty before anything ran", () => {
    expect(buildWeek(input, "2026-12-07")).toMatchObject({ promises: [], total: { target: 0, percent: null }, energy: null, bestRun: 0 });
  });
});

describe("a month", () => {
  it("is measured up to today while it runs", () => {
    const month = buildMonth(input, "2026-12");
    expect(month.days).toHaveLength(31);
    expect(month.promises.find(({ id }) => id === "read")).toMatchObject({ kept: 4, target: 10 });
  });
});

describe("the weeks and months beside", () => {
  it("go from the first record to now", () => {
    expect(weekAround(undefined, "2026-12-09", TODAY)).toEqual({ current: "2026-12-21", before: "2026-12-14", after: null });
    expect(weekAround("2026-12-10", "2026-12-09", TODAY)).toEqual({ current: "2026-12-07", before: null, after: "2026-12-14" });
    expect(monthAround("2026-11", "2026-11-30", TODAY)).toEqual({ current: "2026-11", before: null, after: "2026-12" });
    expect(monthAround(undefined, undefined, "2027-01-02")).toEqual({ current: "2027-01", before: null, after: null });
  });

  it("stay inside for a time that is not there", () => {
    expect(weekAround("2030-01-01", "2026-12-09", TODAY).current).toBe("2026-12-21");
    expect(weekAround("nonsense", "2026-12-09", TODAY).current).toBe("2026-12-21");
    expect(monthAround("2026-13", "2026-11-30", TODAY).current).toBe("2026-12");
    expect(monthAround("1999-01", "2026-11-30", TODAY).current).toBe("2026-11");
  });
});

it("puts the days of one week together, Monday to Sunday", () => {
  const days = ["2026-12-22", "2026-12-21", "2026-12-20", "2026-12-14"].map((key) => ({ key }) as DayRecord);
  expect(weeksOf(days).map((week) => week.map(({ key }) => key.slice(8)))).toEqual([["22", "21"], ["20", "14"]]);
});
