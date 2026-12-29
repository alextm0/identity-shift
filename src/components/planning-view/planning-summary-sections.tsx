import type { AntiGoal, SimplifiedGoal } from "@/lib/validators";
import { Disclosure } from "@/components/ui/disclosure";

interface PlanningSummarySectionsProps {
    backlogGoals: SimplifiedGoal[];
    antiVision?: string;
    antiGoals: AntiGoal[];
    futureYouLetter?: string;
    brainDump?: string;
}

export function PlanningSummarySections({ backlogGoals, antiVision, antiGoals, futureYouLetter, brainDump }: PlanningSummarySectionsProps) {
    const hasAntiGoals = antiGoals.length > 0 || !!antiVision;
    if (backlogGoals.length === 0 && !hasAntiGoals && !futureYouLetter && !brainDump) return null;

    return (
        <section aria-labelledby="planning-notes-title" className="flex flex-col gap-3">
            <h2 id="planning-notes-title" className="diri-title text-ink">Written while planning</h2>
            <div className="diri-surface-2 divide-y divide-border overflow-clip rounded-2xl">
                {backlogGoals.length > 0 && (
                    <Disclosure
                        title="Other goals"
                        detail={<span className="diri-caption tabular-nums">{backlogGoals.length}</span>}
                    >
                        <ul className="diri-body list-disc flex flex-col gap-1.5 pl-5 text-ink-secondary marker:text-ink-muted">
                            {backlogGoals.map((goal) => <li key={goal.id}>{goal.text}</li>)}
                        </ul>
                    </Disclosure>
                )}
                {hasAntiGoals && (
                    <Disclosure title="Who I refuse to become">
                        <div className="diri-body flex flex-col gap-4 text-ink-secondary">
                            {antiGoals.length > 0 && (
                                <ul className="list-disc flex flex-col gap-1.5 pl-5 marker:text-ink-muted">
                                    {antiGoals.map((antiGoal) => <li key={antiGoal.id}>{antiGoal.text}</li>)}
                                </ul>
                            )}
                            {antiVision && (
                                <div>
                                    <h3 className="diri-caption text-ink-muted">If I failed</h3>
                                    <p className="mt-0.5 whitespace-pre-wrap">{antiVision}</p>
                                </div>
                            )}
                        </div>
                    </Disclosure>
                )}
                {futureYouLetter && (
                    <Disclosure title="Letter to myself">
                        <p className="diri-body max-w-prose whitespace-pre-wrap text-ink-secondary">{futureYouLetter}</p>
                    </Disclosure>
                )}
                {brainDump && (
                    <Disclosure title="What was on my mind">
                        <p className="diri-body max-w-prose whitespace-pre-wrap text-ink-secondary">{brainDump}</p>
                    </Disclosure>
                )}
            </div>
        </section>
    );
}
