"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Segmented } from "@/components/ui/segmented";
import type { YearDay } from "@/use-cases/year";
import { winsByMonth } from "@/use-cases/wins";
import { formatDay } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import { keptShade } from "./kept";

type Show = "kept" | "wins";
const SHOWS: { value: Show; label: string }[] = [{ value: "kept", label: "Promises" }, { value: "wins", label: "Wins" }];

const LEGEND: Record<Show, { label: string; className: string }[]> = {
  kept: [
    { label: "Not logged", className: "border border-ink-muted" },
    { label: "Under half kept", className: keptShade(0) },
    { label: "Half or more", className: keptShade(0.5) },
    { label: "70% or more", className: keptShade(1) },
  ],
  wins: [
    { label: "A win", className: "bg-primary" },
    { label: "No win written", className: "bg-fill-hover" },
  ],
};

function squareClass(day: YearDay, show: Show) {
  if (show === "wins") return day.win ? "bg-primary" : "bg-fill-hover";
  if (day.state === "logged") return keptShade(day.ratio);
  if (day.state === "missed") return "border border-ink-muted";
  return "bg-fill-hover";
}

/** The whole year at a glance: twelve small months, one square per day. With wins, a month opens what was good in it. */
export function YearDays({ days, daysLogged, daysMissed }: { days: YearDay[]; daysLogged: number; daysMissed: number }) {
  const [show, setShow] = useState<Show>("kept");
  const [picked, setPicked] = useState<string | null>(null);
  const months = Array.from({ length: 12 }, (_, month) =>
    days.filter((d) => Number(d.key.slice(5, 7)) === month + 1)
  );
  const wins = winsByMonth(days);
  const total = wins.reduce((sum, month) => sum + month.wins.length, 0);
  const open = wins.find((month) => month.key === picked) ?? wins.at(-1);

  return (
    <section aria-labelledby="days-title" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="days-title" className="diri-title text-ink">Day by day</h2>
        <p className="diri-caption tabular-nums text-ink-secondary">
          {show === "wins" ? `${total} ${total === 1 ? "win" : "wins"}` : `${daysLogged} logged, ${daysMissed} not`}
        </p>
      </div>
      <Segmented label="What the squares show" value={show} options={SHOWS} onChange={setShow} className="sm:max-w-xs" />
      <ol className="diri-surface-2 grid grid-cols-3 gap-x-5 gap-y-4 rounded-2xl p-4 sm:grid-cols-4 lg:grid-cols-6">
        {months.map((month) => {
          const first = new Date(`${month[0].key}T00:00:00`);
          const key = month[0].key.slice(0, 7);
          const logged = month.filter((d) => d.state === "logged").length;
          const missed = month.filter((d) => d.state === "missed").length;
          const won = month.filter((d) => d.win).length;
          const squares = (
            <>
              <span className="diri-micro block text-ink-secondary">
                {format(first, "MMM")}
                <span className="sr-only">
                  {show === "wins" ? `: ${won} ${won === 1 ? "win" : "wins"}` : `: ${logged} days logged, ${missed} not logged`}
                </span>
              </span>
              <span aria-hidden className="grid grid-cols-7 gap-0.5">
                {month.map((day, i) => (
                  <span
                    key={day.key}
                    title={day.key}
                    style={i === 0 ? { gridColumnStart: ((first.getDay() + 6) % 7) + 1 } : undefined}
                    className={cn("aspect-square rounded-[3px]", squareClass(day, show))}
                  />
                ))}
              </span>
            </>
          );
          return (
            <li key={key}>
              {show === "wins" && won > 0 ? (
                <button
                  type="button"
                  aria-pressed={open?.key === key}
                  onClick={() => setPicked(key)}
                  className="diri-focus -m-1.5 w-[calc(100%+0.75rem)] flex flex-col gap-1.5 rounded-lg p-1.5 text-left transition-colors duration-140 hover:bg-fill-hover aria-pressed:bg-fill-active"
                >
                  {squares}
                </button>
              ) : (
                <div className="flex flex-col gap-1.5">{squares}</div>
              )}
            </li>
          );
        })}
      </ol>
      <ul className="diri-caption flex flex-wrap items-center gap-x-4 gap-y-1.5 text-ink-secondary">
        {LEGEND[show].map(({ label, className }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-3 rounded-[3px]", className)} />
            {label}
          </li>
        ))}
      </ul>

      <p aria-live="polite" className="sr-only">
        {show === "wins" && open ? `Wins of ${formatDay(`${open.key}-01`, "MMMM")}` : ""}
      </p>

      {show === "wins" && (open ? (
        <div className="flex flex-col gap-2 pt-2">
          <h3 className="diri-body text-ink-secondary">{formatDay(`${open.key}-01`, "MMMM")}</h3>
          <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
            {open.wins.map(({ key, win }) => (
              <li key={key} className="flex gap-4 px-4 py-3">
                <span className="diri-body w-14 shrink-0 tabular-nums text-ink-secondary">{formatDay(key, "EEE d")}</span>
                <span className="diri-body min-w-0 wrap-anywhere text-ink">{win}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : days.every((d) => d.state !== "future") ? (
        <p className="diri-body text-ink-secondary">No wins were written in this year.</p>
      ) : (
        <p className="diri-body text-ink-secondary">
          No wins in this year yet. Write one when you{" "}
          <Link href="/dashboard/finish" className="text-link underline-offset-2 hover:underline">finish the day</Link>.
        </p>
      ))}
    </section>
  );
}
