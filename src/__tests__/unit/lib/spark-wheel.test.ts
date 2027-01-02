import { describe, expect, it } from "vitest";
import {
  LIFE_DIMENSIONS,
  SPARK_DIMENSIONS,
  detectWheelPreset,
  dimensionsForPreset,
} from "@/lib/validators/yearly-review";
import { WheelOfLifeCategorySchema } from "@/lib/validators/planning";
import { prepareWheelValues, analyzeDimensions } from "@/lib/utils/dimension-analysis";
import { wheelScores } from "@/components/planning-wizard/ui/wheel-scores";

const sparkRatings: Record<string, number> = {
  body: 7,
  mind: 6,
  soul: 8,
  romance: 5,
  family: 9,
  friends: 4,
  mission: 8,
  money: 6,
  growth: 7,
  joy: 3,
};

const classicRatings: Record<string, number> = {
  health: 8,
  mental_clarity: 6,
  career: 7,
  learning_building: 9,
  family_friends: 7,
  romance: 5,
  finances: 6,
  recreation: 4,
};

describe("Spark wheel helpers", () => {
  it("detects Classic, Spark, and empty presets with fallback", () => {
    expect(detectWheelPreset(classicRatings)).toBe("classic");
    expect(detectWheelPreset(sparkRatings)).toBe("spark");
    expect(detectWheelPreset({ body: 7 })).toBe("spark");
    expect(detectWheelPreset({ health: 7 })).toBe("classic");
    expect(detectWheelPreset({ romance: 6 })).toBe("classic");
    expect(detectWheelPreset({ romance: 6 }, "spark")).toBe("spark");
    expect(detectWheelPreset({})).toBe("classic");
    expect(detectWheelPreset({}, "spark")).toBe("spark");
    expect(detectWheelPreset(null, "spark")).toBe("spark");
    expect(detectWheelPreset(undefined, "classic")).toBe("classic");
  });

  it("returns the right dimensions per preset", () => {
    expect(dimensionsForPreset("classic")).toEqual(LIFE_DIMENSIONS);
    expect(dimensionsForPreset("spark")).toEqual(SPARK_DIMENSIONS);
    expect(dimensionsForPreset("spark")).toHaveLength(10);
    expect(dimensionsForPreset("classic")).toHaveLength(8);
  });

  it("prepareWheelValues preserves all 10 Spark ratings without resetting to Classic", () => {
    const values = prepareWheelValues(sparkRatings);
    expect(Object.keys(values)).toEqual([...SPARK_DIMENSIONS]);
    expect(values).toEqual(sparkRatings);

    const partialSpark = prepareWheelValues({ body: 9, soul: 4 });
    expect(Object.keys(partialSpark)).toEqual([...SPARK_DIMENSIONS]);
    expect(partialSpark.body).toBe(9);
    expect(partialSpark.soul).toBe(4);
    expect(partialSpark.joy).toBe(5);

    const emptyDefault = prepareWheelValues({});
    expect(Object.keys(emptyDefault)).toEqual([...LIFE_DIMENSIONS]);

    const emptySpark = prepareWheelValues({}, "spark");
    expect(Object.keys(emptySpark)).toEqual([...SPARK_DIMENSIONS]);
  });

  it("analyzeDimensions filters to the detected preset keys", () => {
    const mixed = { ...sparkRatings, health: 1, career: 10 };
    const result = analyzeDimensions(mixed);
    expect(result.sortedDimensions.map((d) => d.key)).not.toContain("health");
    expect(result.sortedDimensions.map((d) => d.key)).not.toContain("career");
    expect(result.sortedDimensions).toHaveLength(10);
    expect(result.weakDimensions[0].key).toBe("joy");
  });

  it("wheelScores preserves all 10 Spark ratings and targets", () => {
    const targets: Record<string, number> = {
      ...sparkRatings,
      joy: 8,
      friends: 7,
    };
    const { current, target } = wheelScores(sparkRatings, targets);
    expect(Object.keys(current)).toEqual([...SPARK_DIMENSIONS]);
    expect(Object.keys(target)).toEqual([...SPARK_DIMENSIONS]);
    expect(current).toEqual(sparkRatings);
    expect(target.joy).toBe(8);
    expect(target.friends).toBe(7);
    expect(target.family).toBe(9);

    const fromEmptyCurrent = wheelScores({}, { body: 8, soul: 9 });
    expect(Object.keys(fromEmptyCurrent.current)).toEqual([...SPARK_DIMENSIONS]);
    expect(fromEmptyCurrent.current.body).toBe(5);
    expect(fromEmptyCurrent.target.body).toBe(8);
    expect(fromEmptyCurrent.target.soul).toBe(9);
  });

  it("WheelOfLifeCategorySchema accepts both Spark and Classic categories", () => {
    for (const dim of SPARK_DIMENSIONS) {
      expect(WheelOfLifeCategorySchema.safeParse(dim).success).toBe(true);
    }
    for (const dim of LIFE_DIMENSIONS) {
      expect(WheelOfLifeCategorySchema.safeParse(dim).success).toBe(true);
    }
    expect(WheelOfLifeCategorySchema.safeParse("not_a_real_area").success).toBe(false);
  });
});
