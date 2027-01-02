import { ALL_DIMENSIONS, type AnyLifeDimension } from "@/lib/validators/yearly-review";

const place = (area: string | null | undefined) => {
  const at = ALL_DIMENSIONS.indexOf(area as AnyLifeDimension);
  return at === -1 ? ALL_DIMENSIONS.length : at;
};

/** Goals in the order of the wheel. The ones without an area come last. */
export function inWheelOrder<G extends { category?: string | null }>(goals: G[]): G[] {
  return [...goals].sort((a, b) => place(a.category) - place(b.category));
}
