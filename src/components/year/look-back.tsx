import { KeptHero } from "@/components/days/kept-hero";
import type { PlanningWithTypedFields } from "@/lib/types";
import { yearGoals, type YearRecord } from "@/use-cases/year";
import { YearDays } from "./year-days";
import { IdentityCard } from "./identity-card";
import { yearFacts } from "./year-facts";
import { YearGoals } from "./year-goals";

/** What the year was meant to be next to what it was, before anything gets rated. */
export function LookBack({ year, plan, record }: { year: number; plan: PlanningWithTypedFields | null; record: YearRecord }) {
  const goals = yearGoals(plan);
  const { total } = record;
  const hasRecord = record.daysLogged > 0;

  if (goals.length === 0 && !hasRecord) {
    return (
      <p className="diri-body text-ink-secondary">
        {year} isn’t in the app yet. Think back for a minute, then go on.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {plan?.futureIdentity && <IdentityCard year={year} text={plan.futureIdentity} />}
      {plan && goals.length > 0 && (
        <section aria-labelledby="then-goals" className="flex flex-col gap-3">
          <h2 id="then-goals" className="diri-title text-ink">How did each goal end?</h2>
          <YearGoals planId={plan.id} goals={goals} records={record.byGoal} closing />
        </section>
      )}
      {hasRecord && (
        <>
          {total.target > 0 && <KeptHero label={`Kept in ${year}`} total={{ ...total, percent: Math.round((total.kept / total.target) * 100) }} facts={yearFacts(record)} />}
          <YearDays days={record.days} daysLogged={record.daysLogged} daysMissed={record.daysMissed} />
        </>
      )}
      {plan?.futureYouLetter && (
        <section aria-labelledby="then-letter" className="flex flex-col gap-3">
          <h2 id="then-letter" className="diri-title text-ink">The letter you wrote</h2>
          <p className="diri-body diri-surface-2 rounded-2xl p-5 wrap-anywhere whitespace-pre-wrap text-ink-secondary">{plan.futureYouLetter}</p>
        </section>
      )}
    </div>
  );
}
