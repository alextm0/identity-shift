import { addDays, addMonths, addWeeks, endOfMonth, format, startOfMonth, startOfWeek } from "date-fns";
import { promiseLook, type PromiseLook } from "@/lib/promise-look";
import type { SprintWithDetails } from "@/lib/types";
import { isAvoid, isThere } from "./commitments";
import { averageEnergy } from "./energy";
import { ringOf, type DayPromiseState, type DayRecord } from "./days";
import { keptTotal, type KeptTotal } from "./kept-total";
import { localKey, localWindow, type PromiseMark } from "./promise-days";
import { keptOf, sameKey, samePromises } from "./streaks";

/** "off" is a day on which nothing was asked, "future" one that has not come yet. */
export type CellState = DayPromiseState | "off" | "future";

export interface PeriodPromise extends KeptTotal, Pick<PromiseLook, "color" | "icon"> {
  id: string;
  text: string;
  avoid: boolean;
  cells: { key: string; state: CellState }[];
}

export interface Period {
  /** YYYY-MM-DD, the first and the last day. */
  from: string;
  to: string;
  /** Each day of it. Days that have not come, or lie before the first record, have none. */
  days: { key: string; record: DayRecord | null }[];
  total: KeptTotal;
  promises: PeriodPromise[];
  energy: number | null;
  /** The most days in a row with something kept. */
  bestRun: number;
  wins: { key: string; win: string }[];
}

interface PeriodInput {
  records: DayRecord[];
  sprints: SprintWithDetails[];
  marks: PromiseMark[];
  /** The person's own day, YYYY-MM-DD */
  today: string;
}

const local = (key: string) => new Date(`${key}T00:00:00`);

/** What a week or a month held. `until` is the last day that counts as owed. */
function buildPeriod({ records, sprints, marks, today }: PeriodInput, from: Date, to: Date, until: Date): Period {
  const [first, last] = [localKey(from), localKey(to)];
  const recordOf = new Map(records.filter((day) => first <= day.key && day.key <= last).map((day) => [day.key, day]));
  const days: Period["days"] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) days.push({ key: localKey(date), record: recordOf.get(localKey(date)) ?? null });

  const parts = sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises)
    .map((promise, index) => ({ promise, sprint, look: promiseLook(promise, index) })));
  const kept = keptOf(parts, marks);

  const promises = samePromises(parts).flatMap((same): PeriodPromise[] => {
    // It looks as it did in this time, also when it goes on in a later experiment
    const shown = same.filter(({ promise, sprint }) => {
      const { startDate, endDate } = localWindow(sprint);
      return startDate <= until && endDate >= from && isThere(promise, first, localKey(until));
    }).at(-1);
    if (!shown) return [];
    const { promise, look } = shown;
    const cells = days.map(({ key, record }) => ({
      key,
      state: key > today ? "future" as const : record?.promises.find((p) => p.same === sameKey(promise))?.state ?? "off" as const,
    }));
    const total = keptTotal(same, kept, from, until);
    if (total.target === 0 && !cells.some(({ state }) => state === "kept" || state === "missed")) return [];
    return [{ id: promise.id, text: promise.text, avoid: isAvoid(promise), color: look.color, icon: look.icon, ...total, cells }];
  });

  let run = 0;
  let bestRun = 0;
  for (const { key, record } of days) {
    if (!record) continue;
    const { kept: done, due } = ringOf(record);
    if (done > 0) bestRun = Math.max(bestRun, ++run);
    else if (due > 0 && key !== today) run = 0; // today is not over
  }

  const known = days.flatMap(({ record }) => record ?? []);
  return {
    from: first,
    to: last,
    days,
    total: keptTotal(parts, kept, from, until),
    promises,
    energy: averageEnergy(known),
    bestRun,
    wins: known.flatMap(({ key, win }) => (win ? [{ key, win }] : [])),
  };
}

/** While it runs, a week or a month is measured up to today: days still to come are not owed yet. */
const measured = (input: PeriodInput, from: Date, to: Date) => {
  const today = local(input.today);
  return buildPeriod(input, from, to, to > today ? today : to);
};

/** Monday to Sunday. */
export function buildWeek(input: PeriodInput, monday: string): Period {
  const from = local(monday);
  return measured(input, from, addDays(from, 6));
}

/** One month (YYYY-MM). */
export function buildMonth(input: PeriodInput, month: string): Period {
  const from = local(`${month}-01`);
  return measured(input, from, endOfMonth(from));
}

interface Around {
  current: string;
  before: string | null;
  after: string | null;
}

const isDay = (value: string | undefined) => Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(local(value).getTime()));

/** The Monday that was asked for, and those beside it. Nothing before the first record, nothing after today. */
export function weekAround(asked: string | undefined, first: string | undefined, today: string): Around {
  const mondayOf = (key: string) => localKey(startOfWeek(local(key), { weekStartsOn: 1 }));
  const [oldest, newest] = [mondayOf(first ?? today), mondayOf(today)];
  const wanted = isDay(asked) ? mondayOf(asked!) : newest;
  const current = wanted > newest ? newest : wanted < oldest ? oldest : wanted;
  const beside = (weeks: number) => localKey(addWeeks(local(current), weeks));
  return { current, before: current > oldest ? beside(-1) : null, after: current < newest ? beside(1) : null };
}

/** The same for months, YYYY-MM. */
export function monthAround(asked: string | undefined, first: string | undefined, today: string): Around {
  const [oldest, newest] = [(first ?? today).slice(0, 7), today.slice(0, 7)];
  const wanted = asked && isDay(`${asked}-01`) ? asked : newest;
  const current = wanted > newest ? newest : wanted < oldest ? oldest : wanted;
  const beside = (months: number) => format(addMonths(startOfMonth(local(`${current}-01`)), months), "yyyy-MM");
  return { current, before: current > oldest ? beside(-1) : null, after: current < newest ? beside(1) : null };
}
