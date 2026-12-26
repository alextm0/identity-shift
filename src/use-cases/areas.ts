import { LIFE_DIMENSIONS, type LifeDimension } from "@/lib/validators/yearly-review";

const place = (area: string | null | undefined) => {
  const at = LIFE_DIMENSIONS.indexOf(area as LifeDimension);
  return at === -1 ? LIFE_DIMENSIONS.length : at;
};

/** Goals in the order of the wheel. The ones without an area come last. */
export function inWheelOrder<G extends { category?: string | null }>(goals: G[]): G[] {
  return [...goals].sort((a, b) => place(a.category) - place(b.category));
}
