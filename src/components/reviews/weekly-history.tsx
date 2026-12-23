"use client";

import { useState } from "react";
import Link from "next/link";
import { addDays } from "date-fns";
import { usePersonNow } from "@/components/layout/person-now";
import { Button } from "@/components/ui/button";
import type { WeeklyReview } from "@/lib/types";
import { formatDay } from "@/lib/date-utils";
import { localKey } from "@/use-cases/promise-days";
import { reviewWeek } from "@/use-cases/week-review";
import { changeText } from "./change-text";

const SHOWN = 3;

/** About the change of the week before. */
const CHANGE_HAPPENED: Record<string, string> = {
  yes: "The change before this one happened.",
  partly: "The change before this one happened partly.",
  no: "The change before this one did not happen.",
};

/** Alerts are saved as "SCOPE_OVERLOAD: the sentence". The oldest ones have only the name. */
function alertText(alert: string) {
  const sentence = alert.replace(/^[A-Z_]+(:\s*|$)/, "");
  if (sentence) return sentence;
  const name = alert.toLowerCase().replace(/_/g, " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function WeeklyHistory({ reviews }: { reviews: WeeklyReview[] }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const shown = isExpanded ? reviews : reviews.slice(0, SHOWN);
  // Recent ones can be opened again, to put a mistake right
  const recent = localKey(addDays(usePersonNow(), -13));

  return (
    <section aria-labelledby="history-title" className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="history-title" className="diri-title text-ink">Past reviews</h2>
        {reviews.length > 0 && (
          <p className="diri-caption tabular-nums text-ink-secondary">{reviews.length} saved</p>
        )}
      </div>

      {reviews.length === 0 ? (
        <p className="diri-body text-ink-secondary">No reviews yet.</p>
      ) : (
        <ul id="history-list" className="diri-surface-2 divide-y divide-border rounded-2xl">
          {shown.map((review) => {
            const alerts = (review.alerts as string[] | null) ?? [];
            return (
              <li key={review.id} className="px-4 py-3.5">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="diri-body text-ink">{changeText(review)}</p>
                  <p className="diri-caption shrink-0 tabular-nums text-ink-secondary">
                    {formatDay(reviewWeek(review.weekEndDate), "MMM d, yyyy")}
                  </p>
                </div>
                {reviewWeek(review.weekEndDate) >= recent && (
                  <Link
                    href={`/dashboard/weekly/review?week=${reviewWeek(review.weekEndDate)}`}
                    className="diri-body inline-flex min-h-11 items-center text-link underline-offset-2 hover:underline md:min-h-0"
                  >
                    Change your answers
                  </Link>
                )}
                {review.lastChange && (
                  <p className="diri-body text-ink-secondary">{CHANGE_HAPPENED[review.lastChange]}</p>
                )}
                {review.changeReason && (
                  <p className="diri-body break-words text-ink-secondary">{review.changeReason}</p>
                )}
                {alerts.length > 0 && (
                  <div className="diri-caption mt-2 text-ink-secondary">
                    <p className="text-ink">What stood out</p>
                    <ul>
                      {alerts.map((alert) => <li key={alert}>{alertText(alert)}</li>)}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {reviews.length > SHOWN && (
        <Button
          type="button"
          variant="outline"
          aria-expanded={isExpanded}
          aria-controls="history-list"
          onClick={() => setIsExpanded(!isExpanded)}
          className="w-full sm:w-auto"
        >
          {isExpanded ? "Show fewer" : `Show all ${reviews.length} reviews`}
        </Button>
      )}
    </section>
  );
}
