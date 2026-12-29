"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search, Trophy, X } from "lucide-react";
import { PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { formatDay } from "@/lib/date-utils";
import { monthsOf, searchDays, weeksOf, type DayRecord } from "@/use-cases/days";
import { DayRow } from "./day-row";
import { DaySheet } from "./day-sheet";
import { Wins } from "./wins";

const MONTHS_AT_ONCE = 2;
const FOUND_AT_ONCE = 30;
const TOOL = "size-11 rounded-full md:size-9 aria-pressed:bg-primary aria-pressed:text-primary-foreground";

export type DaysView = "all" | "wins";

/** The month, which leads to its calendar. */
function MonthTitle({ month }: { month: string }) {
  return (
    <h2 id={`month-${month}`}>
      <Link href={`/dashboard/monthly?month=${month}`} className="diri-focus -mx-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-ink md:min-h-9">
        <span className="diri-title">{formatDay(`${month}-01`, "MMMM yyyy")}</span>
        <ChevronRight className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden />
      </Link>
    </h2>
  );
}

/** Every day, newest first, with a search through the person's own words. */
export function DaysList({ days, today, initialView = "all" }: { days: DayRecord[]; today: string; initialView?: DaysView }) {
  const [view, setView] = useState(initialView);
  // In the address, so that coming back from a day lands on the same list
  const show = (next: DaysView) => {
    setView(next);
    window.history.replaceState(null, "", next === "wins" ? "?view=wins" : window.location.pathname);
  };
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(MONTHS_AT_ONCE);
  const [foundShown, setFoundShown] = useState(FOUND_AT_ONCE);
  const [open, setOpen] = useState<string | null>(null);
  const tool = useRef<HTMLButtonElement>(null);
  const wanted = useDeferredValue(query.trim());
  const months = useMemo(() => monthsOf(days), [days]);
  const found = useMemo(() => (wanted ? searchDays(days, wanted) : []), [days, wanted]);

  const search = (next: boolean) => {
    setSearching(next);
    if (next) {
      if (view === "wins") show("all");
    } else {
      setQuery("");
      tool.current?.focus();
    }
  };

  return (
    <>
      <PageHeader title={view === "wins" ? "Wins" : "Days"}>
        <Tooltip content="Wins">
          <Button type="button" variant="secondary" size="icon" aria-label="Wins" aria-pressed={view === "wins"} className={TOOL}
            onClick={() => {
              setSearching(false);
              setQuery("");
              show(view === "wins" ? "all" : "wins");
            }}>
            <Trophy className="size-5" strokeWidth={1.75} aria-hidden />
          </Button>
        </Tooltip>
        <Tooltip content="Search">
          <Button ref={tool} type="button" variant="secondary" size="icon" aria-label="Search" aria-pressed={searching} onClick={() => search(!searching)} className={TOOL}>
            <Search className="size-5" strokeWidth={1.75} aria-hidden />
          </Button>
        </Tooltip>
      </PageHeader>

      {searching && (
        <div className="relative">
          <Search aria-hidden strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" />
          <Input
            type="text"
            autoFocus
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
            onKeyDown={(event) => event.key === "Escape" && search(false)}
            className="px-10"
          />
          <button
            type="button"
            aria-label="Close the search"
            onClick={() => search(false)}
            className="diri-focus absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-ink-muted hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      )}

      <p aria-live="polite" className="sr-only">
        {view !== "wins" && wanted ? (found.length === 0 ? "No day mentions that" : `${found.length} ${found.length === 1 ? "day" : "days"} found`) : ""}
      </p>

      {view === "wins" ? <Wins days={days} onOpen={setOpen} /> : wanted ? (
        <section className="flex flex-col gap-3">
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
                  <DayRow key={match.day.key} day={match.day} isToday={match.day.key === today} found={match.found} onOpen={setOpen} />,
                ];
              })}
            </ul>
          )}
          {found.length > foundShown && (
            <Button className="self-start" variant="outline" onClick={() => setFoundShown(foundShown + FOUND_AT_ONCE)}>Show more</Button>
          )}
        </section>
      ) : (
        <>
          {months.slice(0, shown).map((month) => (
            <section key={month.key} aria-labelledby={`month-${month.key}`} className="flex flex-col gap-3">
              <MonthTitle month={month.key} />
              {/* A card for each week, so that a month can be read at a glance */}
              {weeksOf(month.days).map((week) => (
                <ul key={week[0].key} className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
                  {week.map((day) => <DayRow key={day.key} day={day} isToday={day.key === today} onOpen={setOpen} />)}
                </ul>
              ))}
            </section>
          ))}
          {months.length > shown && (
            <Button variant="outline" className="w-full sm:w-auto sm:self-start" onClick={() => setShown(shown + MONTHS_AT_ONCE)}>Show earlier months</Button>
          )}
        </>
      )}

      <DaySheet days={days} open={open} onOpen={setOpen} today={today} from="days" />
    </>
  );
}
