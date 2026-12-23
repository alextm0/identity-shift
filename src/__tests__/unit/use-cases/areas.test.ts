import { describe, expect, it } from "vitest";
import { lifeAreas, ratingLine } from "@/use-cases/areas";
import type { GoalRecord, YearGoal } from "@/use-cases/year";

const goal = (id: string, category?: string) => ({ id, text: id, category }) as YearGoal;
const record = (...active: boolean[]): GoalRecord => ({ kept: 0, target: 0, weeks: [], experiments: active.map((a, i) => ({ id: `${i}`, name: `${i}`, active: a })) });

describe("areas of life", () => {
  const areas = lifeAreas(
    [goal("run", "health"), goal("sleep", "health"), goal("thesis", "career"), goal("old")],
    { sleep: record(false, true), thesis: record(false) },
    { health: 5, career: 7 }, { health: 8 }
  );
  const of = (label: string) => areas.find((a) => a.label === label)!;

  it("has all eight, and one more only for goals without an area", () => {
    expect(areas).toHaveLength(9);
    expect(areas.at(-1)).toMatchObject({ area: null, label: "No area" });
    expect(lifeAreas([goal("run", "health")], {}, null, null)).toHaveLength(8);
    expect(areas.flatMap((a) => a.goals)).toHaveLength(4);
  });

  it("knows where an experiment is running, was, or never was", () => {
    expect([of("Health").served, of("Career").served, of("Romance").served]).toEqual(["now", "before", "never"]);
  });

  it("says how an area was rated, and nothing when it was not", () => {
    expect(["Health", "Career", "Romance"].map((l) => ratingLine(of(l)))).toEqual(["5 of 10, target 8", "7 of 10", null]);
    expect(ratingLine({ rating: 6, target: 6 })).toBe("6 of 10");
  });
});
