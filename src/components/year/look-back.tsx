import { Figures } from "@/components/reviews/figures";
import type { PlanningWithTypedFields } from "@/lib/types";
import { yearGoals, type YearRecord } from "@/use-cases/year";
import { YearDays } from "./year-days";
import { lifeAreas } from "@/use-cases/areas";
import { YearGoals } from "./year-goals";

/** What the year was meant to be next to what it was, before anything gets rated. */
export function LookBack({ year, plan, record }: { year: number; plan: PlanningWithTypedFields | null; record: YearRecord }) {
  const goals = yearGoals(plan);
  const { total } = record;
  const hasRecord = record.daysLogged > 0;

  if (goals.length === 0 && !hasRecord) {
    return (
      <p className="diri-body text-ink-secondary">
        There is no plan or record for {year} in the app. Think back for a minute, then go on to the wheel.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {plan?.futureIdentity && (
        <section aria-labelledby="then-title">
          <h2 id="then-title" className="diri-body text-ink-secondary">In December {year}, I’m the kind of person who…</h2>
          <p className="diri-title mt-1 wrap-anywhere text-pretty text-ink">{plan.futureIdentity}</p>
        </section>
      )}
      {plan && goals.length > 0 && (
        <section aria-labelledby="then-goals" className="space-y-3">
          <h2 id="then-goals" className="diri-title text-ink">How did each goal end?</h2>
          <YearGoals planId={plan.id} areas={lifeAreas(goals, record.byGoal, null, null).filter((a) => a.goals.length > 0)} records={record.byGoal} closing open={false} />
        </section>
      )}
      {hasRecord && (
        <>
          <Figures
            label={`${year} in numbers`}
            figures={[
              { label: "Promises kept", value: total.kept, unit: `of ${total.target}` },
              { label: "Days logged", value: record.daysLogged, unit: `of ${record.daysLogged + record.daysMissed}` },
              { label: "Experiments", value: total.experiments.length, unit: "" },
            ]}
          />
          <YearDays days={record.days} daysLogged={record.daysLogged} daysMissed={record.daysMissed} />
        </>
      )}
      {plan?.futureYouLetter && (
        <section aria-labelledby="then-letter" className="space-y-3">
          <h2 id="then-letter" className="diri-title text-ink">The letter you wrote</h2>
          <p className="diri-body diri-surface-2 rounded-2xl p-5 wrap-anywhere whitespace-pre-wrap text-ink-secondary">{plan.futureYouLetter}</p>
        </section>
      )}
    </div>
  );
}
