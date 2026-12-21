import { cn } from '@/lib/utils';

export interface PromiseProgress {
  key: string;
  label: string;
  unitsThisWeek: number;
  weeklyTarget: number;
  progress: number;
  isComplete: boolean;
  sprintName?: string;
}

/** Each promise and how often it was kept this week. */
export function WeekPromises({ promises }: { promises: PromiseProgress[] }) {
  const severalExperiments = new Set(promises.map((p) => p.sprintName)).size > 1;

  return (
    <section aria-labelledby="promises-title" className="space-y-3">
      <h2 id="promises-title" className="text-[1.0625rem] font-semibold text-white">This week</h2>
      <ul className="glass-panel divide-y divide-white/[0.08]">
        {promises.map((p) => (
          <li key={p.key} className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[0.9375rem] text-white">{p.label}</p>
                {severalExperiments && <p className="text-[0.8125rem] text-white/65">{p.sprintName}</p>}
              </div>
              <p className={cn('shrink-0 text-[0.9375rem] tabular-nums', p.isComplete ? 'text-action-emerald' : 'text-white/65')}>
                {p.unitsThisWeek} of {p.weeklyTarget}
              </p>
            </div>
            <div
              role="progressbar"
              aria-label={`${p.label}: ${p.unitsThisWeek} of ${p.weeklyTarget} this week`}
              aria-valuenow={Math.round(p.progress)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 overflow-hidden rounded-full bg-white/10"
            >
              <div className="h-full rounded-full bg-action-emerald" style={{ width: `${p.progress}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
