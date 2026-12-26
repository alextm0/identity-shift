import { PLANNING_STEPS } from "@/lib/constants/planning";
import { REVIEW_WIZARD_STEPS } from "@/lib/constants/review";

type Draft = { status: string | null; currentStep: number | null } | null | undefined;

export interface YearSteps {
  reviewYear: number;
  planningYear: number;
  /** 0 not started, 1 done. */
  review: number;
  plan: number;
  /** What the running experiment still needs, or null when it serves a goal of the coming year. */
  attach: "running" | "over" | "none" | null;
}

/** How far a guided flow is. One that was opened shows a little, one on its last step is not done yet. */
export function shareOf(draft: Draft, steps: number): number {
  if (!draft) return 0;
  return draft.status === "completed" ? 1 : Math.min(steps, Math.max(1, draft.currentStep ?? 1)) / (steps + 1);
}

export const reviewShare = (draft: Draft) => shareOf(draft, REVIEW_WIZARD_STEPS);
export const planShare = (draft: Draft) => shareOf(draft, PLANNING_STEPS.length);
