import { Check } from 'lucide-react';

const DAYS = [
    {
        day: 'Monday',
        kept: true,
        proof: 'Chapter 3, 14 pages.',
        noticed: 'Easy when the phone stays in the kitchen.',
    },
    {
        day: 'Tuesday',
        kept: false,
        proof: 'None. Fell asleep on the sofa.',
        noticed: 'Late dinner, then one more episode.',
    },
];

/** Two logged days, one kept and one missed. */
export function ExampleDays() {
    return (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface-1">
            {DAYS.map((d) => (
                <li key={d.day} className="flex flex-col gap-3 p-4 sm:px-8 sm:py-5">
                    <div className="flex items-center justify-between gap-4">
                        <h3 className="diri-body font-medium text-ink">{d.day}</h3>
                        {d.kept ? (
                            <p className="diri-body flex items-center gap-1.5 text-status-active-ink">
                                <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
                                Kept
                            </p>
                        ) : (
                            <p className="diri-body text-ink-secondary">Not kept</p>
                        )}
                    </div>
                    <dl className="diri-body grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-1">
                        <dt className="text-ink-muted">Proof</dt>
                        <dd className="text-ink">{d.proof}</dd>
                        <dt className="text-ink-muted">Noticed</dt>
                        <dd className="text-ink">{d.noticed}</dd>
                    </dl>
                </li>
            ))}
        </ul>
    );
}
