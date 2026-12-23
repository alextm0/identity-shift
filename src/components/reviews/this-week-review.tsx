import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { WeeklyReview } from "@/lib/types";
import { changeText } from "./change-text";

/** The way into the review, or what came out of it. */
export function ThisWeekReview({ review }: { review: WeeklyReview | null }) {
  if (!review) {
    return (
      <section className="diri-surface-2 rounded-2xl p-5">
        <h2 className="diri-title text-ink">Look back at your week</h2>
        <p className="diri-body mt-0.5 mb-4 text-ink-secondary">A few short questions, ending in one change.</p>
        <Button asChild size="lg" className="w-full sm:w-auto"><Link href="/dashboard/weekly/review">Start</Link></Button>
      </section>
    );
  }
  return (
    <section aria-labelledby="change-title" className="diri-surface-2 space-y-3 rounded-2xl p-5">
      <div>
        <h2 id="change-title" className="diri-body text-ink-secondary">Your change this week</h2>
        <p className="diri-title wrap-anywhere text-ink">{changeText(review)}</p>
        {review.shareLine && <p className="diri-body mt-2 wrap-anywhere text-ink-secondary">{review.shareLine}</p>}
      </div>
      <Button asChild variant="outline"><Link href="/dashboard/weekly/review">Look back at your week</Link></Button>
    </section>
  );
}
