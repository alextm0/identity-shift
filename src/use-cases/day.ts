import { dayKey } from "@/lib/date-utils";
import type { SprintGoal, SprintPromise, SprintWithDetails } from "@/lib/types";
import { isPromiseScheduledForDay } from "@/lib/scoring";
import { isAvoid } from "./commitments";

type DaySprint = Pick<SprintWithDetails, "id" | "active" | "startDate" | "endDate" | "goals">;

/** Every experiment that ran on a day (YYYY-MM-DD), also when it has ended since. The open ones come first. */
export function sprintsOnDay<S extends DaySprint>(sprints: S[], day: string): S[] {
  return sprints
    .filter((s) => dayKey(s.startDate) <= day && day <= dayKey(s.endDate))
    .sort((a, b) => Number(b.active) - Number(a.active) || dayKey(b.startDate).localeCompare(dayKey(a.startDate)));
}

export const sprintOnDay = <S extends DaySprint>(sprints: S[], day: string): S | undefined => sprintsOnDay(sprints, day)[0];

/** The promises that belong to a day: those owed on that weekday, and every weekly one. */
export function promisesOnDay(sprint: Pick<DaySprint, "goals"> | undefined, day: string): (SprintPromise & { goal: SprintGoal })[] {
  const noon = new Date(`${day}T10:00:00Z`);
  return (sprint?.goals ?? []).flatMap(({ promises, ...goal }) =>
    promises
      .filter((p) => p.type === "weekly" || isPromiseScheduledForDay(p.scheduleDays, noon))
      .map((p) => ({ ...p, goal }))
  );
}

/** Things to avoid that nobody has said anything about yet. Finishing the day says that they did not happen. */
export function stillOpen(promises: { id: string; kind?: string | null }[], answered: { promiseId: string }[]): string[] {
  const done = new Set(answered.map((a) => a.promiseId));
  return promises.filter((p) => isAvoid(p) && !done.has(p.id)).map((p) => p.id);
}
