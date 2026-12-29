"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/date-utils";
import type { DayRecord } from "@/use-cases/days";
import { winsByMonth } from "@/use-cases/wins";

const MONTHS_AT_ONCE = 3;

/** Only the good things, one line a day: how the time went by. */
export function Wins({ days, onOpen }: { days: DayRecord[]; onOpen: (key: string) => void }) {
  const [shown, setShown] = useState(MONTHS_AT_ONCE);
  const months = winsByMonth(days);
  if (months.length === 0) {
    return (
      <p className="diri-body text-ink-secondary">
        No wins yet. Write one when you{" "}
        <Link href="/dashboard/finish" className="text-link underline-offset-2 hover:underline">finish the day</Link>.
      </p>
    );
  }
  return (
    <>
      {months.slice(0, shown).map((month) => (
        <section key={month.key} aria-labelledby={`wins-${month.key}`} className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id={`wins-${month.key}`} className="diri-title text-ink">{formatDay(`${month.key}-01`, "MMMM yyyy")}</h2>
            <p className="diri-caption tabular-nums text-ink-secondary">{month.wins.length} {month.wins.length === 1 ? "win" : "wins"}</p>
          </div>
          <ul className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
            {month.wins.map(({ key, win }) => (
              <li key={key}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => onOpen(key)}
                  className="flex min-h-12 w-full gap-4 px-4 py-3 text-left transition-colors duration-140 hover:bg-fill-hover focus-visible:rounded-2xl focus-visible:-outline-offset-2"
                >
                  <span className="diri-body w-14 shrink-0 tabular-nums text-ink-secondary">{formatDay(key, "EEE d")}</span>
                  <span className="diri-body min-w-0 wrap-anywhere text-ink">{win}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {months.length > shown && (
        <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={() => setShown(shown + MONTHS_AT_ONCE)}>Show earlier months</Button>
      )}
    </>
  );
}
