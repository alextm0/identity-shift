import Link from "next/link";
import { format } from "date-fns";
import { PromiseDays } from "@/components/today/promise-days";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { KeptTotal } from "@/use-cases/kept-total";
import type { DayNote, Gap, PromiseStatistics } from "@/use-cases/statistics";

const asDate = (key: string) => new Date(`${key}T00:00:00`);
const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

function change(current: KeptTotal, previous: KeptTotal) {
  if (current.percent === null || previous.percent === null) return null;
  if (current.percent === previous.percent) return "The same as the 28 days before";
  return `${current.percent > previous.percent ? "Up" : "Down"} from ${previous.percent}% in the 28 days before`;
}

export function KeptComparison({ current, previous }: { current: KeptTotal; previous: KeptTotal }) {
  const compared = change(current, previous);
  return (
    <section aria-labelledby="kept-title" className="diri-surface-2 rounded-2xl p-4">
      <h2 id="kept-title" className="diri-body text-ink-secondary">Promises kept</h2>
      <p className="diri-display mt-1 tabular-nums text-ink">{current.percent ?? 0}%</p>
      <p className="diri-caption tabular-nums text-ink-secondary">{current.kept} of {current.target}</p>
      <div className="mt-3 space-y-1.5">
        <ProgressBar label={`These 28 days: ${current.percent ?? 0}% kept`} value={current.percent ?? 0} />
        {compared && <ProgressBar label={`The 28 days before: ${previous.percent}% kept`} value={previous.percent ?? 0} tone="neutral" />}
      </div>
      {compared && <p className="diri-caption mt-2 text-ink-secondary">{compared}</p>}
    </section>
  );
}

export function Streak({ current, best }: { current: number; best: number }) {
  return (
    <section aria-labelledby="streak-title" className="diri-surface-2 rounded-2xl p-4">
      <h2 id="streak-title" className="diri-body text-ink-secondary">Days in a row</h2>
      <p className="diri-display mt-1 tabular-nums text-ink">{current}</p>
      <p className="diri-caption tabular-nums text-ink-secondary">Best: {days(best)}</p>
      <div className="mt-3">
        <ProgressBar label={`${days(current)} in a row, the best is ${best}`} value={best > 0 ? (current / best) * 100 : 0} />
      </div>
      <p className="diri-caption mt-2 text-ink-secondary">
        {current === 0 ? "One kept promise today starts a new row." : "At least one promise kept each day."}
      </p>
    </section>
  );
}

export function PromiseRecords({ promises }: { promises: PromiseStatistics[] }) {
  const severalExperiments = new Set(promises.map((p) => p.experiment)).size > 1;
  return (
    <section aria-labelledby="each-title" className="space-y-3">
      <h2 id="each-title" className="diri-title text-ink">Each promise</h2>
      <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
        {promises.map((promise) => (
          <li key={promise.id} data-hue={promise.color} className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="diri-body wrap-anywhere text-ink">{promise.text}</h3>
                {promise.notRecorded > 0 && (
                  <p className="diri-caption tabular-nums text-ink-secondary">{days(promise.notRecorded)} not logged</p>
                )}
                {promise.archivedOn && <p className="diri-caption tabular-nums text-ink-secondary">Archived {format(asDate(promise.archivedOn), "MMMM d")}</p>}
                {severalExperiments && <p className="diri-caption wrap-anywhere text-ink-secondary">{promise.experiment}</p>}
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="diri-body text-ink">{promise.percent ?? 0}%</p>
                <p className="diri-caption text-ink-secondary">{promise.kept} of {promise.target}</p>
              </div>
            </div>
            <PromiseDays label={promise.text} days={promise.days} />
          </li>
        ))}
      </ul>
      <ul className="diri-caption flex flex-wrap items-center gap-x-4 gap-y-1.5 text-ink-secondary">
        <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] bg-ink-secondary" />Kept</li>
        <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] border border-ink-muted" />Missed</li>
        {promises.some((promise) => promise.notRecorded > 0) && (
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] border border-dashed border-ink-muted/60" />Missed, not logged</li>
        )}
        <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] bg-fill-active" />Nothing owed</li>
      </ul>
    </section>
  );
}

function gapDates({ from, to }: Gap) {
  const [first, last] = [asDate(from), asDate(to)];
  if (from === to) return format(first, "EEEE, MMMM d");
  return `${format(first, "MMMM d")} to ${format(last, first.getMonth() === last.getMonth() ? "d" : "MMMM d")}`;
}

/** Stretches in which nothing at all was kept. */
export function Gaps({ gaps }: { gaps: Gap[] }) {
  if (gaps.length === 0) return null;
  return (
    <section aria-labelledby="gaps-title" className="space-y-3">
      <h2 id="gaps-title" className="diri-title text-ink">Gaps</h2>
      <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
        {gaps.map((gap) => (
          <li key={gap.from} className="diri-body flex items-baseline justify-between gap-4 px-4 py-3 tabular-nums">
            <span className="text-ink">{gapDates(gap)}</span>
            <span className="shrink-0 text-ink-secondary">{days(gap.days)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The latest lines of proof and what was noticed. */
export function DayNotes({ notes }: { notes: DayNote[] }) {
  if (notes.length === 0) return null;
  return (
    <section aria-labelledby="notes-title" className="space-y-3">
      <h2 id="notes-title" className="diri-title text-ink">Latest notes</h2>
      <ul className="diri-surface-2 divide-y divide-border overflow-hidden rounded-2xl">
        {notes.map((note) => (
          <li key={note.date}>
            <Link
              href={`/dashboard/daily?date=${note.date}&from=statistics`}
              prefetch={false}
              className="block space-y-0.5 px-4 py-3 transition-colors duration-140 hover:bg-fill-hover focus-visible:-outline-offset-2"
            >
              <p className="diri-caption text-ink-secondary">{format(asDate(note.date), "EEEE, MMMM d")}</p>
              {note.proof && <p className="diri-body wrap-anywhere text-ink">{note.proof}</p>}
              {note.noticed && <p className="diri-body wrap-anywhere text-ink-secondary">{note.noticed}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
