import { dayKey } from "@/lib/date-utils";
import type { SprintGoal, SprintPromise, SprintWithDetails } from "@/lib/types";
import { isPromiseScheduledForDay } from "@/lib/scoring";
import { isAvoid, isThere } from "./commitments";
import { isDayOff } from "./days-off";
import { localDay } from "./promise-days";
import { samePromises } from "./streaks";

type DaySprint = Pick<SprintWithDetails, "id" | "active" | "startDate" | "endDate" | "goals">;

/** Every experiment that ran on a day (YYYY-MM-DD), also when it has ended since. The open ones come first. */
export function sprintsOnDay<S extends DaySprint>(sprints: S[], day: string): S[] {
  return sprints
    .filter((s) => dayKey(s.startDate) <= day && day <= dayKey(s.endDate))
    .sort((a, b) => Number(b.active) - Number(a.active) || dayKey(b.startDate).localeCompare(dayKey(a.startDate)));
}

export const sprintOnDay = <S extends DaySprint>(sprints: S[], day: string): S | undefined => sprintsOnDay(sprints, day)[0];

/** The promises that belong to a day: those owed on that weekday, and every weekly one. None on a day off. */
export function promisesOnDay(sprint: Pick<SprintWithDetails, "goals" | "daysOff"> | undefined, day: string): (SprintPromise & { goal: SprintGoal })[] {
  if (isDayOff(sprint?.daysOff, day)) return [];
  return (sprint?.goals ?? []).flatMap(({ promises, ...goal }) =>
    promises
      .filter((p) => isThere(p, day))
      .filter((p) => p.type === "weekly" || isPromiseScheduledForDay(p.scheduleDays, localDay(day)))
      .map((p) => ({ ...p, goal }))
  );
}

/**
 * The promises that the page of one day asks about, from every experiment that ran on it. One that ended and went on
 * that day is asked about once, by the part that has the answer: a slip for something to avoid, else what was kept.
 * `also` are its other parts with an answer, which change with it.
 */
export function askedOnDay(sprints: SprintWithDetails[], day: string, answers: { promiseId: string; completed: boolean }[]) {
  const answer = new Map(answers.map(({ promiseId, completed }) => [promiseId, completed]));
  const isDue = (p: SprintPromise) => p.type === "weekly" || isPromiseScheduledForDay(p.scheduleDays, localDay(day));
  // A part with an answer belongs to the others, also when it was not for this weekday
  const parts = sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => (goal.promises ?? [])
    .filter((p) => isThere(p, day) && (isDue(p) || answer.has(p.id)))
    .map((promise) => ({ promise, sprint, goalId: goal.goalId }))));
  return samePromises(parts).filter((same) => same.some(({ promise }) => isDue(promise))).map((same) => {
    const newest = same[same.length - 1];
    const { promise, goalId } = [...same].reverse().find((part) => answer.get(part.promise.id) === !isAvoid(part.promise)) ?? newest;
    return { ...promise, goalId, also: same.map((part) => part.promise.id).filter((id) => id !== promise.id && answer.has(id)) };
  });
}

/**
 * The other parts of each promise to avoid something, for one that went on in a new experiment on the day of `sprints`
 * or was added again. It happened or it did not: what is saved about one part must not say the opposite of another.
 */
export function otherAvoidParts(sprints: Pick<SprintWithDetails, "goals" | "startDate" | "endDate">[]): Record<string, string[]> {
  const avoid = sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => (goal.promises ?? []).filter(isAvoid).map((promise) => ({ promise, sprint }))));
  return Object.fromEntries(samePromises(avoid).map((same) => same.map(({ promise }) => promise.id)).filter((ids) => ids.length > 1)
    .flatMap((ids) => ids.map((id) => [id, ids.filter((other) => other !== id)])));
}

/** Things to avoid that nobody has said anything about yet. Finishing the day says that they did not happen. */
export function stillOpen(promises: { id: string; kind?: string | null }[], answered: { promiseId: string }[]): string[] {
  const done = new Set(answered.map((a) => a.promiseId));
  return promises.filter((p) => isAvoid(p) && !done.has(p.id)).map((p) => p.id);
}
