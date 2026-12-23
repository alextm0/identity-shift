import { dayKey } from "@/lib/date-utils";
import type { SprintWithDetails } from "@/lib/types";
import type { CreatePromiseData } from "@/lib/validators";
import { toPromiseDraft } from "./promise-draft";
import { samePromises } from "./streaks";

/** The series a promise belongs to. One that began where it stands is its own. */
export const seriesOf = ({ id, seriesId }: { id: string; seriesId?: string | null }) => seriesId ?? id;

/**
 * Every promise the person has made, once each, as it last stood: what a new one can continue. Newest first.
 * A draft carries the look and the settings over, and its series so that the record goes on.
 */
export function earlierPromises(sprints: SprintWithDetails[]): (CreatePromiseData & { seriesId: string })[] {
  const parts = sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises.map((promise) => ({ promise, sprint }))));
  const newest = samePromises(parts).map((same) => same[same.length - 1]);
  // From the cache the dates are text, so they are compared as days
  newest.sort((a, b) => dayKey(b.sprint.startDate).localeCompare(dayKey(a.sprint.startDate)) || a.promise.sortOrder - b.promise.sortOrder);
  // One that changed its kind on the way stands in two groups of one series. It is offered once, as it stands now
  const offered = new Map<string, (typeof newest)[number]["promise"]>();
  for (const { promise } of newest) if (!offered.has(seriesOf(promise))) offered.set(seriesOf(promise), promise);
  return [...offered].map(([seriesId, promise]) => ({ ...toPromiseDraft(promise), id: undefined, seriesId }));
}

/** What is left to offer: not what another promise in the same form already holds. */
export const stillFree = <P extends { seriesId: string }>(earlier: P[], others: { id?: string; seriesId?: string | null }[]) => {
  const held = new Set(others.map(({ id, seriesId }) => seriesId ?? id));
  return earlier.filter((promise) => !held.has(promise.seriesId));
};

/**
 * The series each new promise may join, in order. Only one of the person's own, and only one that nothing else in the
 * same experiment holds: two cards of one promise would count each day twice.
 */
export function joinable(wanted: (string | null | undefined)[], own: Set<string>, taken: Set<string>): (string | null)[] {
  const held = new Set(taken);
  return wanted.map((series) => {
    if (!series || !own.has(series) || held.has(series)) return null;
    held.add(series);
    return series;
  });
}
