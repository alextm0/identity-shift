import { ProgressBar } from '@/components/ui/progress-bar';
import { cn } from '@/lib/utils';

export interface PromiseProgress {
  key: string;
  label: string;
  unitsThisWeek: number;
  weeklyTarget: number;
  progress: number;
  isComplete: boolean;
  sprintName?: string;
  /** The goal of the year it serves. */
  yearGoal?: string;
}

/** Each promise and how often it was kept this week. */
export function WeekPromises({ promises }: { promises: PromiseProgress[] }) {
  const severalExperiments = new Set(promises.map((p) => p.sprintName)).size > 1;

  return (
    <section aria-labelledby="promises-title" className="space-y-3">
      <h2 id="promises-title" className="diri-title text-ink">This week</h2>
      <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
        {promises.map((p) => (
          <li key={p.key} className="space-y-2.5 px-4 py-3.5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="diri-body text-ink">{p.label}</p>
                {p.yearGoal && <p className="diri-caption wrap-anywhere text-ink-secondary">For: {p.yearGoal}</p>}
                {severalExperiments && <p className="diri-caption text-ink-secondary">{p.sprintName}</p>}
              </div>
              <p className={cn('diri-body shrink-0 tabular-nums', p.isComplete ? 'text-status-active-ink' : 'text-ink-secondary')}>
                {p.unitsThisWeek} of {p.weeklyTarget}
              </p>
            </div>
            <ProgressBar label={`${p.label}: ${p.unitsThisWeek} of ${p.weeklyTarget} this week`} value={p.progress} />
          </li>
        ))}
      </ul>
    </section>
  );
}
