import { BookOpen, Brain, BriefcaseBusiness, Flag, Heart, HeartPulse, Palmtree, PiggyBank, Users, type LucideIcon } from "lucide-react";
import { DIMENSION_LABELS, LIFE_DIMENSIONS, type LifeDimension } from "@/lib/validators/yearly-review";

/** How each part of life looks, on every page. `example` is something one could want in it. */
const LOOKS: Record<LifeDimension, { icon: LucideIcon; short: string; example: string }> = {
  health: { icon: HeartPulse, short: "Health", example: "Run a half marathon" },
  mental_clarity: { icon: Brain, short: "Clarity", example: "No phone after nine" },
  career: { icon: BriefcaseBusiness, short: "Career", example: "Lead my first project" },
  learning_building: { icon: BookOpen, short: "Learning", example: "Ship something I made" },
  family_friends: { icon: Users, short: "People", example: "Call my parents every week" },
  romance: { icon: Heart, short: "Romance", example: "One evening a week for us" },
  finances: { icon: PiggyBank, short: "Money", example: "Save three months of rent" },
  recreation: { icon: Palmtree, short: "Fun", example: "Go somewhere new each season" },
};

const isArea = (area: unknown): area is LifeDimension => LIFE_DIMENSIONS.includes(area as LifeDimension);

/** Goals can be without an area, and older ones can name one that is gone. */
export function areaLook(area: string | null | undefined) {
  return isArea(area) ? { ...LOOKS[area], label: DIMENSION_LABELS[area] } : { icon: Flag, short: "Other", label: "No area", example: "Become a runner" };
}
