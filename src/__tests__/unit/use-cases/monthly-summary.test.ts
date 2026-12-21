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
      goals: [],
    } as unknown as SprintWithDetails;
    const logs = [
      { id: "a", date: d("2026-12-20"), energy: 3 },
      { id: "b", date: d("2026-12-21"), energy: 4 },
    ] as unknown as DailyLog[];
    const promiseLogs = [
      { id: "p1", date: d("2026-12-20"), completed: true, promiseId: "x" },
      { id: "p2", date: d("2026-12-21"), completed: true, promiseId: "x" },
    ] as unknown as PromiseLog[];

    const summary = calculateMonthlySummary(logs, sprint, promiseLogs, d("2026-12-01"), d("2026-12-31"));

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

    const summary = calculateMonthlySummary(logs, sprint, promiseLogs, d("2026-12-01"), d("2026-12-31"), d("2026-12-22"));

    expect(summary.daysToLog).toBe(2);
    expect(summary.totalPromisesTarget).toBe(2);
    expect(summary.promisesKeptRatio).toBe(0.5);
  });
});
