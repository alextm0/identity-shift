import { describe, expect, it } from "vitest";
import { buildWeek } from "@/use-cases/period";
import type { SprintWithDetails } from "@/lib/types";

describe("the week's count", () => {
  it("never says more was kept than was owed", () => {
    const sprint = {
      startDate: new Date("2026-12-14T00:00:00Z"), endDate: new Date("2027-01-10T00:00:00Z"),
      goals: [{ id: "g", goalText: "Goal", promises: [
        { id: "walk", text: "walk", type: "weekly", weeklyTarget: 1 },
        { id: "read", text: "read", type: "weekly", weeklyTarget: 2 },
      ] }],
    } as unknown as SprintWithDetails;
    const marks = [14, 15, 16].map((day) => ({ promiseId: "walk", completed: true, date: new Date(`2026-12-${day}T10:00:00Z`) }));

    const summary = buildWeek({ records: [], sprints: [sprint], marks, today: "2026-12-20" }, "2026-12-14");

    expect(summary.total).toMatchObject({ kept: 1, target: 3 });
  });
});
