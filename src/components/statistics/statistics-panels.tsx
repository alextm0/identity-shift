import { format } from "date-fns";
import { PromiseChip } from "@/components/days/promise-chip";
import { MARKED } from "@/components/today/day-marks";
import { PromiseDays } from "@/components/today/promise-days";
import { cn } from "@/lib/utils";
import type { PromiseStatistics } from "@/use-cases/statistics";

const asDate = (key: string) => new Date(`${key}T00:00:00`);
/** Each promise with its days. `empty` are the days on which nothing at all was kept: they stand out in every chart. */
export function PromiseRecords({ promises, empty }: { promises: PromiseStatistics[]; empty?: Set<string> }) {
  const severalExperiments = new Set(promises.map((p) => p.experiment)).size > 1;
  return (
    <section aria-labelledby="each-title" className="flex flex-col gap-3">
      <h2 id="each-title" className="diri-title text-ink">Promises</h2>
      <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
        {promises.map((promise) => (
          <li key={promise.id} data-hue={promise.color} className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-3">
              <PromiseChip color={promise.color} icon={promise.icon} size="md" />
              <div className="min-w-0 flex-1">
                <h3 className="diri-body wrap-anywhere text-ink">{promise.text}</h3>
                {promise.archivedOn && <p className="diri-caption tabular-nums text-ink-secondary">Archived {format(asDate(promise.archivedOn), "MMMM d")}</p>}
                {severalExperiments && <p className="diri-caption wrap-anywhere text-ink-secondary">{promise.experiment}</p>}
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="diri-title text-ink">{promise.percent ?? 0}%</p>
                <p className="diri-caption text-ink-secondary">{promise.kept} of {promise.target}</p>
              </div>
            </div>
            <PromiseDays label={promise.text} days={promise.days} marked={empty} />
          </li>
        ))}
      </ul>
      <ul className="diri-caption flex flex-wrap items-center gap-x-4 gap-y-1.5 text-ink-secondary">
        <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] bg-ink-secondary" />Kept</li>
        <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] border border-ink-muted" />Missed</li>
        {promises.some((promise) => promise.notRecorded > 0) && (
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 shrink-0 rounded-[3px] border border-dashed border-ink-muted/60" />Missed, not logged</li>
        )}
        {empty && empty.size > 0 && (
          <li className="flex items-center gap-1.5"><span aria-hidden className={cn("size-3 rounded-[3px] border", MARKED)} />Nothing kept that day</li>
        )}
        <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] bg-fill-active" />Nothing owed</li>
      </ul>
    </section>
  );
}
