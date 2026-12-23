import { describe, it, expect } from "vitest";
import { calculateMonthlySummary } from "@/use-cases/monthly-summary";
import type { DailyLog, PromiseLog, SprintWithDetails } from "@/lib/types";

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

describe("calculateMonthlySummary", () => {
  it("ignores logs outside the sprint dates", () => {
    const sprint = {
      id: "s1",
      startDate: d("2026-12-21"),
      endDate: d("2027-01-04"),
      goals: [{ id: "g", goalText: "Read", promises: [{ id: "x", text: "Read", type: "daily", scheduleDays: [] }] }],
    } as unknown as SprintWithDetails;
    const logs = [
      { id: "a", date: d("2026-12-20"), energy: 3 },
      { id: "b", date: d("2026-12-21"), energy: 4 },
    ] as unknown as DailyLog[];
    const promiseLogs = [
      { id: "p1", date: d("2026-12-20"), completed: true, promiseId: "x" },
      { id: "p2", date: d("2026-12-21"), completed: true, promiseId: "x" },
    ] as unknown as PromiseLog[];

    const summary = calculateMonthlySummary(logs, [sprint], promiseLogs, d("2026-12-01"), d("2026-12-31"));

    expect(summary.daysLogged).toBe(1);
    expect(summary.totalPromisesKept).toBe(1);
  });

  it("judges only days that have happened since the experiment started", () => {
    const sprint = {
      id: "s1",
      startDate: d("2026-12-21"),
      endDate: d("2027-01-17"),
      goals: [{ id: "g", goalText: "Read", promises: [{ id: "x", text: "Read", type: "daily", scheduleDays: [] }] }],
    } as unknown as SprintWithDetails;
    const logs = [{ id: "a", date: d("2026-12-21"), energy: null }, { id: "b", date: d("2026-12-22"), energy: null }] as unknown as DailyLog[];
    const promiseLogs = [{ id: "p", date: d("2026-12-21"), completed: true, promiseId: "x" }] as unknown as PromiseLog[];

    const summary = calculateMonthlySummary(logs, [sprint], promiseLogs, d("2026-12-01"), d("2026-12-31"), d("2026-12-22"));

    expect(summary.daysToLog).toBe(2);
    expect(summary.totalPromisesTarget).toBe(2);
    expect(summary.promisesKeptRatio).toBe(0.5);
  });

  const range = (first: string, count: number) => Array.from({ length: count }, (_, i) => new Date(d(first).getTime() + i * 86_400_000));
  const written = (days: Date[]) => days.map((date) => ({ id: String(date), date, energy: 3 })) as unknown as DailyLog[];
  const marks = (promiseId: string, days: Date[]) => days.map((date) => ({ promiseId, date, completed: true })) as unknown as PromiseLog[];
  const read = { id: "read", text: "Read", type: "daily", scheduleDays: [] };
  const gym = { id: "gym", text: "Gym", type: "weekly", weeklyTarget: 2 };
  const experiment = (id: string, first: string, last: string, promises: object[]) =>
    ({ id, startDate: d(first), endDate: d(last), daysOff: [], goals: [{ id: `goal-${id}`, goalText: id, promises }] }) as unknown as SprintWithDetails;

  it("counts every experiment that ran in the month, and the days between them for nothing", () => {
    const days = range("2027-01-01", 31);
    const sprints = [experiment("new", "2027-01-20", "2027-02-16", [read]), experiment("old", "2026-12-21", "2027-01-17", [{ ...read, id: "before" }])];
    const summary = calculateMonthlySummary(written(days), sprints, [...marks("before", days.slice(0, 17)), ...marks("read", days.slice(19))], d("2027-01-01"), d("2027-01-31"));
    expect(summary).toMatchObject({ daysLogged: 29, daysToLog: 29, totalPromisesKept: 29, totalPromisesTarget: 29, goalsRatio: 1 });
    expect(summary.calendarData[17]).toMatchObject({ running: false, hasLog: false });
  });

  it("does not let extra in one promise hide what another one missed", () => {
    const days = range("2026-12-07", 7);
    const summary = calculateMonthlySummary(
      written(days), [experiment("a", "2026-12-07", "2026-12-13", [read, gym])], [...marks("gym", days), ...marks("read", days.slice(0, 2))], d("2026-12-01"), d("2026-12-31"),
    );
    expect(summary).toMatchObject({ totalPromisesKept: 4, totalPromisesTarget: 9 });
    expect(summary.weeklySummaries[1]).toMatchObject({ kept: 4, committed: 9 });
  });

  it("owes nothing of the month before in its first week", () => {
    const days = range("2026-11-30", 24);
    const summary = calculateMonthlySummary(written(days), [experiment("a", "2026-11-02", "2026-12-27", [read])], marks("read", days), d("2026-12-01"), d("2026-12-31"), d("2026-12-23"));
    expect(summary.weeklySummaries[0]).toMatchObject({ kept: 6, committed: 6, weekStart: d("2026-12-01") });
    expect(summary).toMatchObject({ totalPromisesKept: 23, totalPromisesTarget: 23, daysLogged: 23, daysToLog: 23 });
  });
});
