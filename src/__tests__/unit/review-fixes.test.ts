import { describe, expect, it } from "vitest";
import { OneChangeOption } from "@/lib/enums";
import { changeThisWeek, isFirstShareLine, firstShareLine } from "@/use-cases/week-review";
import { calculateWeeklySummary } from "@/use-cases/weekly-summary";
import type { PromiseLog, SprintWithDetails } from "@/lib/types";

const review = (sunday: string, changeText: string) =>
  ({ weekEndDate: new Date(`${sunday}T10:00:00Z`), oneChange: OneChangeOption.KEEP_SAME, changeText });

describe("the change on Today", () => {
  const reviews = [review("2026-12-27", "Next one"), review("2026-12-20", "Last one")];

  it("stays last Sunday's while the week is reviewed early", () => {
    expect(changeThisWeek(reviews, new Date("2026-12-22T12:00:00"))?.changeText).toBe("Last one");
  });

  it("hands over on Sunday", () => {
    expect(changeThisWeek(reviews, new Date("2026-12-27T12:00:00"))?.changeText).toBe("Next one");
  });
});

describe("the line to send", () => {
  it("is known as the app's own, whatever the count was", () => {
    for (const isOver of [true, false]) {
      expect(isFirstShareLine(firstShareLine({ kept: 2, target: 3, change: "Walk (early).", isOver }), "Walk (early).")).toBe(true);
    }
    expect(isFirstShareLine(firstShareLine({ kept: 0, target: 0, change: null, isOver: true }), null)).toBe(true);
  });

  it("is the person's own once they touched it", () => {
    expect(isFirstShareLine("This week I kept 2 of 3 promises. Proud of it.", null)).toBe(false);
    expect(isFirstShareLine("This week I kept 2 of 3 promises. Next week: run.", "Walk")).toBe(false);
  });
});

describe("the week's count", () => {
  it("never says more was kept than was owed", () => {
    const sprint = {
      startDate: new Date("2026-12-14T00:00:00Z"), endDate: new Date("2027-01-10T00:00:00Z"),
      goals: [{ id: "g", goalText: "Goal", promises: [
        { id: "walk", text: "walk", type: "weekly", weeklyTarget: 1 },
        { id: "read", text: "read", type: "weekly", weeklyTarget: 2 },
      ] }],
    } as unknown as SprintWithDetails;
    const marks = [14, 15, 16].map((day) => ({ promiseId: "walk", completed: true, date: new Date(`2026-12-${day}T10:00:00Z`) })) as unknown as PromiseLog[];

    const summary = calculateWeeklySummary([], [sprint], marks, new Date("2026-12-20T12:00:00Z"));

    expect([summary.totalPromisesKept, summary.totalPromisesTarget]).toEqual([1, 3]);
  });
});
