import { DIMENSION_LABELS, LIFE_DIMENSIONS, type LifeDimension } from "@/lib/validators/yearly-review";
import type { GoalRecord, YearGoal } from "./year";

type Wheel = Record<string, number> | null | undefined;

export interface Area {
  /** Null for goals that were written without one. */
  area: LifeDimension | null;
  label: string;
  /** How it was rated, from 1 to 10, when it was. */
  rating: number | null;
  target: number | null;
  goals: YearGoal[];
  /** Whether an experiment serves one of its goals now, did so before, or never did. */
  served: "now" | "before" | "never";
}

/** The areas of the wheel in its own order, with the goals of the year in each. Goals without an area come last. */
export function lifeAreas(goals: YearGoal[], records: Record<string, GoalRecord>, wheel: Wheel, target: Wheel): Area[] {
  const isKnown = (goal: YearGoal) => LIFE_DIMENSIONS.includes(goal.category as LifeDimension);
  const served = (own: YearGoal[]): Area["served"] => {
    const experiments = own.flatMap((goal) => records[goal.id]?.experiments ?? []);
    return experiments.some((e) => e.active) ? "now" : experiments.length > 0 ? "before" : "never";
  };
  const areas: Area[] = LIFE_DIMENSIONS.map((area) => {
    const own = goals.filter((goal) => goal.category === area);
    return { area, label: DIMENSION_LABELS[area], rating: wheel?.[area] ?? null, target: target?.[area] ?? null, goals: own, served: served(own) };
  });
  const rest = goals.filter((goal) => !isKnown(goal));
  return rest.length > 0 ? [...areas, { area: null, label: "No area", rating: null, target: null, goals: rest, served: served(rest) }] : areas;
}

/** "5 of 10, target 8" */
export function ratingLine({ rating, target }: Pick<Area, "rating" | "target">): string | null {
  if (rating === null) return target === null ? null : `Target ${target}`;
  return target === null || target === rating ? `${rating} of 10` : `${rating} of 10, target ${target}`;
}
