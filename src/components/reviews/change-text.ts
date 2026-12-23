import { OneChangeOption } from "@/lib/enums";

const LABELS: Record<string, string> = {
  [OneChangeOption.CUT_SCOPE]: "Cut scope",
  [OneChangeOption.ADD_RECOVERY]: "Add recovery",
  [OneChangeOption.FIX_MORNING]: "Fix the morning",
  [OneChangeOption.REMOVE_DISTRACTION]: "Remove a distraction",
  [OneChangeOption.KEEP_SAME]: "Keep it the same",
};

export const oneChangeLabel = (id: string) => LABELS[id] ?? id;

/** The chosen change in the person's own words, or its name when they wrote none. */
export const changeText = (review: { oneChange: string; changeText: string | null }) => review.changeText?.trim() || oneChangeLabel(review.oneChange);
