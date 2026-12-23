import { getWeeklyReviews } from "@/data-access/reviews";
import { getSprints } from "@/data-access/sprints";
import { getRequiredSession } from "@/lib/auth/server";
import { dayKey } from "@/lib/date-utils";
import { getUserNow } from "@/lib/user-time-zone";
import { getDays } from "@/queries/days";
import { getGoalChoices } from "@/queries/year";
import { experimentRecord, questionOf } from "@/use-cases/experiment-record";
import { reviewWeek } from "@/use-cases/week-review";

/** One experiment with everything known about it, or null when it is not theirs. */
export async function getExperiment(id: string) {
  const { user } = await getRequiredSession();
  const sprints = await getSprints(user.id);
  const sprint = sprints.find((s) => s.id === id);
  if (!sprint) return null;

  const [{ today, days }, reviews, choices] = await Promise.all([
    getDays(),
    getWeeklyReviews(user.id),
    getUserNow(user.id).then((now) => getGoalChoices(user.id, now)),
  ]);
  const goals = choices.filter((choice) => sprint.goals.some((goal) => goal.goalId === choice.id));
  const record = experimentRecord(sprint, days, today);
  // The weeks it ran in. A review is filed under the Sunday that ends its week.
  const changes = reviews
    .map((review) => ({ ...review, week: reviewWeek(review.weekEndDate) }))
    .filter((review) => review.week >= dayKey(sprint.startDate) && review.sprintId === sprint.id)
    .sort((a, b) => a.week.localeCompare(b.week));

  return { sprint, today, record, goals, changes, question: questionOf(sprint, choices.map((c) => c.text)) };
}
