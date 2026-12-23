"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Segmented } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDay } from "@/lib/date-utils";
import { monthsOf, searchDays, type DayRecord, type DayRow as Row } from "@/use-cases/days";
import { DayRow } from "./day-row";
import { Wins } from "./wins";

const MONTHS_AT_ONCE = 2;
const FOUND_AT_ONCE = 30;

function EmptyDays({ from, to, count, off }: Extract<Row, { type: "empty" }>) {
  const last = formatDay(to, "d");
  return (
    <li className="diri-caption flex items-center justify-between gap-4 px-4 py-2.5 text-ink-muted tabular-nums">
      <span>{count === 1 ? formatDay(from, "MMMM d") : `${formatDay(from, "MMMM d")} to ${last}`}</span>
      <span>{off ? (count === 1 ? "Day off" : `${count} days off`) : count === 1 ? "Nothing recorded" : `${count} days not recorded`}</span>
    </li>
  );
}

export type DaysView = "all" | "wins";
const VIEWS: { value: DaysView; label: string }[] = [{ value: "all", label: "Everything" }, { value: "wins", label: "Wins" }];

/** Every day, newest first, with a search through the person's own words. */
export function DaysList({ days, today, initialView = "all" }: { days: DayRecord[]; today: string; initialView?: DaysView }) {
  const [view, setView] = useState(initialView);
  // In the address, so that coming back from a day lands on the same list
  const show = (next: DaysView) => {
    setView(next);
    window.history.replaceState(null, "", next === "wins" ? "?view=wins" : window.location.pathname);
  };
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(MONTHS_AT_ONCE);
  const [foundShown, setFoundShown] = useState(FOUND_AT_ONCE);
  const wanted = useDeferredValue(query.trim());
  const months = useMemo(() => monthsOf(days, today), [days, today]);
  const found = useMemo(() => (wanted ? searchDays(days, wanted) : []), [days, wanted]);

  return (
    <div className="space-y-6">
      <Segmented label="What to show" value={view} options={VIEWS} onChange={show} className="sm:max-w-xs" />
      {view === "wins" ? <Wins days={days} /> : <>
      <div className="relative">
        <Search aria-hidden strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" />
        <Input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          aria-label="Search your days"
          placeholder="Search your days"
          autoComplete="off"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setFoundShown(FOUND_AT_ONCE);
          }}
          onKeyDown={(event) => event.key === "Escape" && setQuery("")}
          className="px-10"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear the search"
            onClick={() => setQuery("")}
            className="diri-focus absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-ink-muted hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.75} aria-hidden />
          </button>
        )}
      </div>

      {wanted ? (
        <section aria-live="polite" className="space-y-3">
          <h2 className="diri-body text-ink-secondary">
            {found.length === 0 ? `No day mentions “${wanted}”` : `${found.length} ${found.length === 1 ? "day" : "days"}`}
          </h2>
          {found.length > 0 && (
            <ul className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
              {found.slice(0, foundShown).map((match, i, all) => {
                const month = formatDay(match.day.key, "MMMM yyyy");
                const isNew = i === 0 || formatDay(all[i - 1].day.key, "MMMM yyyy") !== month;
                return [
                  isNew && <li key={month} className="diri-caption bg-fill-hover px-4 py-1.5 text-ink-secondary">{month}</li>,
                  <DayRow key={match.day.key} day={match.day} isToday={match.day.key === today} found={match.found} />,
                ];
              })}
            </ul>
          )}
          {found.length > foundShown && (
            <Button variant="outline" onClick={() => setFoundShown(foundShown + FOUND_AT_ONCE)}>Show more</Button>
          )}
        </section>
      ) : (
        <>
          {months.slice(0, shown).map((month) => (
            <section key={month.key} aria-labelledby={`month-${month.key}`} className="space-y-3">
              <h2 id={`month-${month.key}`} className="diri-title text-ink">{formatDay(`${month.key}-01`, "MMMM yyyy")}</h2>
              <ul className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
                {month.rows.map((row) => row.type === "day"
                  ? <DayRow key={row.day.key} day={row.day} isToday={row.day.key === today} />
                  : <EmptyDays key={row.from} {...row} />)}
              </ul>
            </section>
          ))}
          {months.length > shown && (
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setShown(shown + MONTHS_AT_ONCE)}>Show earlier months</Button>
          )}
        </>
      )}
      </>}
    </div>
  );
}
