import { getAmounts } from "@/data-access/amounts";
import { getWeeklyReviews } from "@/data-access/reviews";
import { getSprints } from "@/data-access/sprints";
import { getRequiredSession } from "@/lib/auth/server";
import { dayKey } from "@/lib/date-utils";
import { getUserNow } from "@/lib/user-time-zone";
import { getDays } from "@/queries/days";
import { getGoalChoices } from "@/queries/year";
import { daysKept } from "@/use-cases/bet";
import { experimentRecord, questionOf } from "@/use-cases/experiment-record";
import { reviewWeek } from "@/use-cases/week-review";

/** One experiment with everything known about it, or null when it is not theirs. */
export async function getExperiment(id: string) {
  const { user } = await getRequiredSession();
  const sprints = await getSprints(user.id);
  const sprint = sprints.find((s) => s.id === id);
  if (!sprint) return null;

  const [{ today, days }, reviews, choices, amounts] = await Promise.all([
    getDays(),
    getWeeklyReviews(user.id),
    getUserNow(user.id).then((now) => getGoalChoices(user.id, now)),
    getAmounts(user.id),
  ]);
  const totals: Record<string, string> = {};
  for (const promise of sprint.goals.flatMap((goal) => goal.promises)) {
    const sum = amounts.filter((a) => a.promiseId === promise.id).reduce((all, a) => all + a.amount, 0);
    if (promise.target && sum > 0) totals[promise.id] = `${sum} ${promise.unit ?? ""}`.trim();
  }
  const goals = choices.filter((choice) => sprint.goals.some((goal) => goal.goalId === choice.id));
  const record = experimentRecord(sprint, days, today);
  // The weeks it ran in. A review is filed under the Sunday that ends its week.
  const changes = reviews
    .map((review) => ({ ...review, week: reviewWeek(review.weekEndDate) }))
    .filter((review) => review.week >= dayKey(sprint.startDate) && review.sprintId === sprint.id)
    .sort((a, b) => a.week.localeCompare(b.week));

  return { sprint, today, record, goals, changes, totals, kept: daysKept(record), question: questionOf(sprint, choices.map((c) => c.text)) };
}

/** What every finished experiment taught, newest first. */
export async function getLearned() {
  const { user } = await getRequiredSession();
  const [sprints, { today, days }] = await Promise.all([getSprints(user.id), getDays()]);
  return sprints
    .filter((sprint) => !sprint.active)
    .sort((a, b) => dayKey(b.endDate).localeCompare(dayKey(a.endDate)))
    .map((sprint) => {
      const record = experimentRecord(sprint, days, today);
      return {
        id: sprint.id,
        name: sprint.name,
        ended: dayKey(sprint.endDate),
        note: sprint.decisionNote ?? "",
        bet: sprint.betDays == null ? null : { bet: sprint.betDays, kept: daysKept(record) },
      };
    });
}
