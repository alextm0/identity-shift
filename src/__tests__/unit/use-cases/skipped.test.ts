import { describe, expect, it } from "vitest";
import type { DailyLog, SprintWithDetails } from "@/lib/types";
import { buildDays, monthsOf } from "@/use-cases/days";
import { skippedWhenEnded } from "@/use-cases/experiment";
import { isOwedOn } from "@/use-cases/promise-days";

// Wednesday, December 23
const TODAY = "2026-12-23";
const at = (key: string) => new Date(`${key}T10:00:00Z`);
const window = { startDate: at("2026-12-21"), endDate: at("2027-01-17") };
const daily = (id: string, over: object = {}) => ({ id, text: id, type: "daily", kind: "do", scheduleDays: [0, 1, 2, 3, 4, 5, 6], ...over });
const experiment = (endDate: string, promises: object[]) => ({
  id: "s", name: "Try", active: false, startDate: window.startDate, endDate: at(endDate),
  goals: [{ id: "g", goalId: "y", goalText: "Goal", promises }],
}) as unknown as SprintWithDetails;

describe("ending an experiment", () => {
  it("skips what today asked for and nobody marked", () => {
    const promises = [
      daily("read"), daily("write"), daily("phone", { kind: "avoid" }), daily("mondays", { scheduleDays: [1] }),
      daily("gym", { type: "weekly", weeklyTarget: 3 }), daily("gone", { archivedOn: "2026-12-22" }),
    ];
    expect(skippedWhenEnded(promises, window, new Set(["read"]), TODAY)).toEqual(["write", "phone"]);
    expect(skippedWhenEnded(promises, { ...window, daysOff: [{ from: TODAY, to: TODAY }] }, new Set(), TODAY)).toEqual([]);
  });

  it("owes nothing for a skipped one on that day, and still does on the others", () => {
    const skipped = daily("write", { skippedOn: TODAY });
    expect(isOwedOn(skipped, window, new Date(2026, 11, 23))).toBe(false);
    expect(isOwedOn(skipped, window, new Date(2026, 11, 22))).toBe(true);
  });

  it("keeps it in sight as skipped, also when that day fell out of the experiment, and counts no miss", () => {
    for (const endDate of [TODAY, "2026-12-22"]) {
      const sprint = experiment(endDate, [daily("write", { skippedOn: TODAY })]);
      const days = buildDays({ today: "2026-12-24", sprints: [sprint], logs: [{ date: at(TODAY), energy: 3 } as DailyLog], marks: [], feelings: [], habitDays: [] });
      expect(days.find((day) => day.key === TODAY)!.promises.map((p) => [p.id, p.state])).toEqual([["write", "skipped"]]);
    }
  });

  it("keeps a day of its own the next day, and shows a late mark as what it says", () => {
    const sprint = experiment("2026-12-22", [daily("write", { skippedOn: TODAY }), daily("read", { skippedOn: TODAY })]);
    const days = buildDays({ today: "2026-12-24", sprints: [sprint], logs: [], marks: [{ promiseId: "read", date: at(TODAY), completed: true }], feelings: [], habitDays: [] });
    expect(days.find((day) => day.key === TODAY)!.promises.map((p) => p.state).sort()).toEqual(["kept", "skipped"]);
    const bare = buildDays({ today: "2026-12-24", sprints: [sprint], logs: [], marks: [], feelings: [], habitDays: [] });
    const [month] = monthsOf(bare, "2026-12-24");
    expect(month.rows.some((row) => row.type === "day" && row.day.key === TODAY)).toBe(true);
  });

  it("does not call a day missed that only holds skipped ones", () => {
    const sprint = experiment(TODAY, [daily("write", { skippedOn: TODAY, startsOn: TODAY })]);
    const [month] = monthsOf(buildDays({ today: "2026-12-24", sprints: [sprint], logs: [], marks: [], feelings: [], habitDays: [] }), "2026-12-24");
    expect(month.rows.filter((row) => row.type === "empty").every((row) => row.type === "empty" && !row.owed)).toBe(true);
  });
});
