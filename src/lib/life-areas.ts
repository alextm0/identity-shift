import { BookOpen, Brain, BriefcaseBusiness, Compass, Flag, Heart, HeartPulse, Home, Palmtree, PiggyBank, Sparkles, Sprout, Sun, Users, type LucideIcon } from "lucide-react";
import { ALL_DIMENSIONS, DIMENSION_LABELS, type AnyLifeDimension } from "@/lib/validators/yearly-review";

/** How each part of life looks, on every page. `example` is something one could want in it. */
const LOOKS: Record<AnyLifeDimension, { icon: LucideIcon; short: string; example: string }> = {
  health: { icon: HeartPulse, short: "Health", example: "Run a half marathon" },
  mental_clarity: { icon: Brain, short: "Clarity", example: "No phone after nine" },
  career: { icon: BriefcaseBusiness, short: "Career", example: "Lead my first project" },
  learning_building: { icon: BookOpen, short: "Learning", example: "Ship something I made" },
  family_friends: { icon: Users, short: "People", example: "Call my parents every week" },
  romance: { icon: Heart, short: "Romance", example: "One evening a week for us" },
  finances: { icon: PiggyBank, short: "Money", example: "Save three months of rent" },
  recreation: { icon: Palmtree, short: "Fun", example: "Go somewhere new each season" },
  body: { icon: HeartPulse, short: "Body", example: "Train 3 times a week" },
  mind: { icon: Brain, short: "Mind", example: "Read 20 minutes before bed" },
  soul: { icon: Sparkles, short: "Soul", example: "10 minutes quiet every morning" },
  family: { icon: Home, short: "Family", example: "Call parents every Sunday" },
  friends: { icon: Users, short: "Friends", example: "Host dinner twice a month" },
  mission: { icon: Compass, short: "Mission", example: "Ship one meaningful project" },
  money: { icon: PiggyBank, short: "Money", example: "Save 25% of income" },
  growth: { icon: Sprout, short: "Growth", example: "Publish one essay a week" },
  joy: { icon: Sun, short: "Joy", example: "One afternoon a week with no agenda" },
};

const isArea = (area: unknown): area is AnyLifeDimension => (ALL_DIMENSIONS as readonly string[]).includes(area as string);

/** Goals can be without an area, and older ones can name one that is gone. */
export function areaLook(area: string | null | undefined) {
  return isArea(area) ? { ...LOOKS[area], label: DIMENSION_LABELS[area] } : { icon: Flag, short: "Other", label: "No area", example: "Become a runner" };
}
