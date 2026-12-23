import { describe, expect, it } from "vitest";
import type { SprintWithDetails } from "@/lib/types";
import { earlierPromises, joinable } from "@/use-cases/series";

const promise = (id: string, over: object = {}) => ({ id, text: id, type: "daily", kind: "do", scheduleDays: null, sortOrder: 0, ...over });
const experiment = (id: string, start: string, promises: object[]) => ({
  id, startDate: new Date(`${start}T10:00:00Z`), endDate: new Date(`${start.slice(0, 8)}28T10:00:00Z`), goals: [{ promises }],
}) as unknown as SprintWithDetails;

describe("earlierPromises", () => {
  it("lists each promise once, as it last stood, newest first", () => {
    const list = earlierPromises([
      experiment("old", "2026-10-01", [promise("a", { text: "Read" }), promise("b", { text: "Walk", sortOrder: 1 })]),
      experiment("new", "2026-11-01", [promise("c", { text: "Read 10 pages", seriesId: "a", color: "teal" })]),
    ]);
    expect(list.map((p) => [p.text, p.seriesId, p.id, p.color])).toEqual([["Read 10 pages", "a", undefined, "teal"], ["Walk", "b", undefined, null]]);
  });
  it("offers a series once, also when it changed its kind on the way", () => {
    const list = earlierPromises([
      experiment("old", "2026-10-01", [promise("a", { text: "Gym" })]),
      experiment("new", "2026-11-01", [promise("b", { text: "Gym", seriesId: "a", type: "weekly", weeklyTarget: 3 })]),
    ]);
    expect(list.map((p) => [p.seriesId, p.type])).toEqual([["a", "weekly"]]);
  });

  it("takes dates as the cache gives them back, as text", () => {
    const cached = JSON.parse(JSON.stringify([experiment("old", "2026-10-01", [promise("a")]), experiment("new", "2026-11-01", [promise("b")])]));
    expect(earlierPromises(cached).map((p) => p.seriesId)).toEqual(["b", "a"]);
  });
});

describe("joinable", () => {
  it("joins only a series of one's own, once in an experiment", () => {
    const own = new Set(["a", "b", "c"]);
    expect(joinable(["a", "someone-else", null, "a", "b", "c"], own, new Set(["c"]))).toEqual(["a", null, null, null, "b", null]);
  });
});
