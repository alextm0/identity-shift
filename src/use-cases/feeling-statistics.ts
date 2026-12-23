import type { Feeling } from "@/lib/types";
import { FEELING_GROUPS, feelingGroup, isPleasant, type FeelingGroup } from "./import/feelings";

/** Below this, a share says more about chance than about the person. */
export const ENOUGH_CHECK_INS = 5;
/** Five check-ins of one evening say little about how someone usually feels. */
export const ENOUGH_DAYS = 3;
const ENOUGH_WITH_TAG = 3;
const TAGS_SHOWN = 5;
const WORDS_SHOWN = 3;

type CheckIn = Pick<Feeling, "day" | "feelings" | "people" | "places" | "events" | "sleepHours">;

export interface GroupShare {
  group: FeelingGroup;
  count: number;
  percent: number;
  words: string[];
}

export interface TagShare {
  name: string;
  count: number;
  pleasant: number;
  percent: number;
}

export interface FeelingStatistics {
  checkIns: number;
  days: number;
  /** Check-ins with only words that are in no group. */
  unsorted: number;
  groups: GroupShare[];
  pleasantPercent: number;
  /** The share in the days before, when there were enough. */
  previousPleasantPercent: number | null;
  people: TagShare[];
  places: TagShare[];
  events: TagShare[];
  sleep: { hours: number; nights: number } | null;
}

/** The group most words of a check-in belong to. The first word decides a tie. */
export function groupOf(words: string[]): FeelingGroup | null {
  const groups = words.map(feelingGroup).filter((group): group is FeelingGroup => group !== null);
  const count = (group: FeelingGroup) => groups.filter((g) => g === group).length;
  return groups.reduce<FeelingGroup | null>((best, group) => (best === null || count(group) > count(best) ? group : best), null);
}

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function mostCommon(words: string[]): string[] {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, WORDS_SHOWN).map(([word]) => word);
}

type Sorted = CheckIn & { group: FeelingGroup };
const sorted = (rows: CheckIn[]): Sorted[] => rows.flatMap((row) => {
  const group = groupOf(row.feelings);
  return group ? [{ ...row, group }] : [];
});
const pleasantOf = (rows: Sorted[]) => rows.filter((row) => isPleasant(row.group)).length;

function tagShares(rows: Sorted[], tagsOf: (row: Sorted) => string[] | null): TagShare[] {
  const names = [...new Set(rows.flatMap((row) => tagsOf(row) ?? []))];
  return names
    .map((name) => {
      const having = rows.filter((row) => tagsOf(row)?.includes(name));
      const pleasant = pleasantOf(having);
      return { name, count: having.length, pleasant, percent: percent(pleasant, having.length) };
    })
    .filter((tag) => tag.count >= ENOUGH_WITH_TAG)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, TAGS_SHOWN);
}

/** How the person felt between two days (YYYY-MM-DD), and in the days before. Null without a check-in. */
export function buildFeelingStatistics(all: CheckIn[], from: string, to: string, previousFrom: string): FeelingStatistics | null {
  const rows = all.filter((row) => row.day >= from && row.day <= to);
  if (rows.length === 0) return null;
  const known = sorted(rows);
  const before = sorted(all.filter((row) => row.day >= previousFrom && row.day < from));
  // Each check-in repeats the sleep of its night, so a night counts once. A night of 0 hours is one that nothing measured
  const nights = [...new Map(rows.filter((row) => (row.sleepHours ?? 0) > 0).map((row) => [row.day, row.sleepHours as number])).values()];

  return {
    checkIns: rows.length,
    days: new Set(rows.map((row) => row.day)).size,
    unsorted: rows.length - known.length,
    groups: FEELING_GROUPS.map((group) => {
      const inGroup = known.filter((row) => row.group === group);
      return {
        group,
        count: inGroup.length,
        percent: percent(inGroup.length, known.length),
        words: mostCommon(inGroup.flatMap((row) => row.feelings).filter((word) => feelingGroup(word) === group)),
      };
    }),
    pleasantPercent: percent(pleasantOf(known), known.length),
    previousPleasantPercent: before.length >= ENOUGH_CHECK_INS && new Set(before.map((row) => row.day)).size >= ENOUGH_DAYS
      ? percent(pleasantOf(before), before.length) : null,
    people: tagShares(known, (row) => row.people),
    places: tagShares(known, (row) => row.places),
    events: tagShares(known, (row) => row.events),
    sleep: nights.length > 0 ? { hours: nights.reduce((a, b) => a + b, 0) / nights.length, nights: nights.length } : null,
  };
}
