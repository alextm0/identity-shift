import { addDays, format, startOfWeek } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { promiseLook, type PromiseColor, type PromiseIconName } from "@/lib/promise-look";
import type { DailyLog, Feeling, HabitDay, SprintWithDetails } from "@/lib/types";
import { isAvoid } from "./commitments";
import { isDayOff } from "./days-off";
import { promisesOnDay, sprintsOnDay } from "./day";
import type { PromiseMark } from "./promise-days";
import { sameKey } from "./streaks";

/** "open" is a weekly promise that was not kept that day, or a promise of today that has no answer yet. Neither is a miss. */
export type DayPromiseState = "kept" | "missed" | "unknown" | "open" | "skipped";

export interface DayPromise {
  id: string;
  /** The same for one promise in every experiment it goes on in. */
  same: string;
  text: string;
  avoid: boolean;
  color: PromiseColor;
  icon: PromiseIconName;
  /** Owed a number of times a week, so on no day in particular. */
  weekly: boolean;
  state: DayPromiseState;
}

export interface DayFeeling {
  /** HH:mm */
  time: string;
  feelings: string[];
  people: string[];
  places: string[];
  events: string[];
  note: string | null;
}

export interface DayHabit {
  name: string;
  kind: string;
  state: string;
  amount: number | null;
  goal: number | null;
  unit: string | null;
  note: string | null;
}

/** What the person wrote on one promise for one day. */
export interface DayComment {
  promise: string;
  color: PromiseColor;
  text: string;
}

/** Everything that is known about one day, from every source. */
export interface DayRecord {
  /** YYYY-MM-DD */
  key: string;
  /** Something was written or marked here. Without that, the day is unknown and not missed. */
  logged: boolean;
  /** The person has this day off, so nothing was owed. */
  off: boolean;
  promises: DayPromise[];
  energy: number | null;
  blocker: string | null;
  win: string | null;
  proof: string | null;
  noticed: string | null;
  note: string | null;
  comments: DayComment[];
  feelings: DayFeeling[];
  sleepHours: number | null;
  exerciseMin: number | null;
  meditationMin: number | null;
  steps: number | null;
  habits: DayHabit[];
}

export interface DaysInput {
  /** The person's own day, YYYY-MM-DD */
  today: string;
  sprints: SprintWithDetails[];
  logs: DailyLog[];
  marks: PromiseMark[];
  feelings: Feeling[];
  habitDays: HabitDay[];
  notes?: { promiseId: string; date: Date; text: string }[];
}

function byDay<T>(items: T[], dayOf: (item: T) => string): Map<string, T[]> {
  const days = new Map<string, T[]>();
  for (const item of items) {
    const key = dayOf(item);
    if (!days.has(key)) days.set(key, []);
    days.get(key)!.push(item);
  }
  return days;
}

/** What says most about a promise that two experiments share on one day comes first. */
const STATES: DayPromiseState[] = ["kept", "missed", "open", "unknown", "skipped"];

const text = (value: string | null | undefined) => value?.trim() || null;
/**
 * Each check-in repeats the numbers of its day so far, so the last one that knows is right. A later 0 does not take
 * the place of a number: nothing is counted back during a day.
 */
export const latest = (values: (number | null)[]) =>
  values.filter((value) => value !== null && value > 0).at(-1) ?? values.filter((value) => value !== null).at(-1) ?? null;

export const isEmptyDay = (day: DayRecord) =>
  !day.logged && day.comments.length === 0 && day.feelings.length === 0 && day.habits.length === 0 && !day.promises.some((p) => p.state === "kept" || p.state === "missed" || p.state === "skipped");

/**
 * How much of a day was kept, as its ring shows it. A weekly promise counts on the days it was kept, and something to
 * avoid once there is an answer about it.
 */
export function ringOf(day: DayRecord): { kept: number; due: number } {
  const kept = day.promises.filter((p) => p.state === "kept").length;
  const missed = day.promises.filter((p) => p.state === "missed" || (!p.avoid && !p.weekly && (p.state === "unknown" || p.state === "open"))).length;
  return { kept, due: kept + missed };
}

/** Every day from the first one with a record up to today, newest first. */
export function buildDays({ today, sprints, logs, marks, feelings, habitDays, notes = [] }: DaysInput): DayRecord[] {
  const logOf = new Map(logs.map((log) => [dayKey(log.date), log]));
  const marksOf = byDay(marks, (mark) => dayKey(mark.date));
  const feelingsOf = byDay(feelings, (row) => row.day);
  const habitsOf = byDay(habitDays, (row) => row.day);
  const notesOf = byDay(notes, (note) => dayKey(note.date));
  const everyPromise = sprints.flatMap((sprint) => sprint.goals.flatMap((goal) => goal.promises));
  const looks = new Map(sprints.flatMap((sprint) =>
    sprint.goals.flatMap((goal) => goal.promises).map((promise, index) => [promise.id, promiseLook(promise, index)] as const)));

  const wordsOfPromise = new Map(everyPromise.map((promise) => [promise.id, promise.text]));

  const first = [...logOf.keys(), ...marksOf.keys(), ...feelingsOf.keys(), ...habitsOf.keys(), ...notesOf.keys(), ...sprints.map((s) => dayKey(s.startDate))].sort()[0];
  if (!first || first > today) return [];

  const days: DayRecord[] = [];
  for (let date = new Date(`${today}T10:00:00Z`); dayKey(date) >= first; date = addDays(date, -1)) {
    const key = dayKey(date);
    const log = logOf.get(key);
    const answers = new Map((marksOf.get(key) ?? []).map((mark) => [mark.promiseId, mark.completed]));
    const checkIns = [...(feelingsOf.get(key) ?? [])].sort((a, b) => a.at.localeCompare(b.at));

    const stateOf = (promise: { id: string; type: string; kind?: string | null; skippedOn?: string | null }): DayPromiseState => {
      const answer = answers.get(promise.id);
      // Left open when its experiment was ended that day: nothing was owed for it. A mark from a page that was
      // still open counts as what it says
      if (answer === undefined && promise.skippedOn === key) return "skipped";
      if (answer) return "kept";
      if (answer === false && (isAvoid(promise) || promise.type !== "weekly")) return "missed";
      // A weekly promise is owed on no day in particular, so there is nothing to know about one
      if (key === today || promise.type === "weekly") return "open";
      return log && !isAvoid(promise) ? "missed" : "unknown";
    };

    // What was owed that day, by each experiment: one can end on the day the next one starts.
    // And what was kept or slipped although it was not owed
    const owed = sprintsOnDay(sprints, key).flatMap((sprint) => promisesOnDay(sprint, key));
    const extra = everyPromise.filter((promise) => answers.has(promise.id) && !owed.some(({ id }) => id === promise.id) && (answers.get(promise.id) || isAvoid(promise)));

    // One promise that ends and goes on that day is there once. It was kept when either part was, and what should
    // have been avoided happened when either part says so
    const promises = new Map<string, DayPromise>();
    // Ending can put this day after the experiment's last one, and the skipped ones are still shown on it
    const skipped = everyPromise.filter((promise) => promise.skippedOn === key);
    for (const promise of [...owed, ...extra, ...skipped]) {
      const same = sameKey(promise);
      const avoid = isAvoid(promise);
      const state = stateOf(promise);
      const before = promises.get(same);
      const states = [state, ...(before ? [before.state] : [])];
      promises.set(same, {
        ...(before ?? {
          id: promise.id, same, text: promise.text, avoid, weekly: promise.type === "weekly",
          color: looks.get(promise.id)?.color ?? "violet", icon: looks.get(promise.id)?.icon ?? "target",
        }),
        state: avoid && states.includes("missed") ? "missed" : STATES.find((one) => states.includes(one))!,
      });
    }

    days.push({
      key,
      logged: Boolean(log),
      off: isDayOff(sprints[0]?.daysOff, key),
      promises: [...promises.values()],
      energy: log?.energy ?? null,
      blocker: text(log?.blockerTag),
      win: text(log?.win),
      proof: text(log?.proof),
      noticed: text(log?.noticed),
      note: text(log?.note),
      comments: (notesOf.get(key) ?? []).flatMap((note) => {
        const promise = wordsOfPromise.get(note.promiseId);
        return promise ? [{ promise, color: looks.get(note.promiseId)?.color ?? "violet", text: note.text }] : [];
      }),
      feelings: checkIns.map((row) => ({
        time: row.at.slice(11, 16), feelings: row.feelings, people: row.people ?? [], places: row.places ?? [], events: row.events ?? [], note: text(row.note),
      })),
      sleepHours: log?.sleepHours ?? latest(checkIns.map((row) => row.sleepHours)),
      exerciseMin: latest(checkIns.map((row) => row.exerciseMin)),
      meditationMin: latest(checkIns.map((row) => row.meditationMin)),
      steps: latest(checkIns.map((row) => row.steps)),
      habits: (habitsOf.get(key) ?? []).map((row) => ({
        name: row.habit, kind: row.kind, state: row.state, amount: row.amount, goal: row.goal, unit: row.unit, note: text(row.note),
      })),
    });
  }
  return days;
}

export interface DayMonth {
  /** YYYY-MM */
  key: string;
  days: DayRecord[];
}

/** Days by month, newest first. */
export function monthsOf(days: DayRecord[]): DayMonth[] {
  const months: DayMonth[] = [];
  for (const day of days) {
    const key = day.key.slice(0, 7);
    if (months.at(-1)?.key !== key) months.push({ key, days: [] });
    months.at(-1)!.days.push(day);
  }
  return months;
}

/** Days from Monday to Sunday together, in the order they come. */
export function weeksOf(days: DayRecord[]): DayRecord[][] {
  const weeks: DayRecord[][] = [];
  let monday = "";
  for (const day of days) {
    const start = format(startOfWeek(new Date(`${day.key}T00:00:00`), { weekStartsOn: 1 }), "yyyy-MM-dd");
    if (start !== monday) weeks.push([]);
    monday = start;
    weeks.at(-1)!.push(day);
  }
  return weeks;
}

const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** What the person wrote or picked that day. The names of promises are left out: they are the same every day. */
function wordsOf(day: DayRecord): string[] {
  return [
    day.win, day.proof, day.noticed, day.note, day.blocker,
    ...day.comments.map((comment) => comment.text),
    ...day.feelings.flatMap((row) => [row.note, ...row.feelings, ...row.people, ...row.places, ...row.events]),
    ...day.habits.map((habit) => habit.note),
    format(new Date(`${day.key}T00:00:00`), "EEEE, MMMM d, yyyy"),
  ].filter((value): value is string => Boolean(value));
}

export interface DayMatch {
  day: DayRecord;
  /** The text around the first word that was found, cut in three so the middle can stand out. */
  found: [before: string, match: string, after: string];
}

const AROUND = 60;

/** Days that hold every word of the search, in any place and with or without accents. */
export function searchDays(days: DayRecord[], query: string): DayMatch[] {
  const terms = plain(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  return days.flatMap((day) => {
    if (isEmptyDay(day)) return [];
    const words = wordsOf(day);
    const all = words.map(plain);
    if (!terms.every((term) => all.some((value) => value.includes(term)))) return [];
    const line = words[all.findIndex((value) => value.includes(terms[0]))].normalize("NFC");
    // Plain text loses accents and an emoji takes two places, so remember which letter each place came from
    const letters = [...line];
    let flat = "";
    const letterAt: number[] = [];
    letters.forEach((letter, i) => {
      const bare = plain(letter);
      flat += bare;
      for (let k = 0; k < bare.length; k++) letterAt.push(i);
    });
    const found = flat.indexOf(terms[0]);
    if (found < 0) return [{ day, found: [line.slice(0, AROUND * 2), "", ""] as DayMatch["found"] }];
    const at = letterAt[found];
    const start = Math.max(0, at - AROUND);
    const end = letterAt[found + terms[0].length - 1] + 1;
    return [{
      day,
      found: [
        `${start > 0 ? "…" : ""}${letters.slice(start, at).join("")}`,
        letters.slice(at, end).join(""),
        `${letters.slice(end, end + AROUND).join("")}${letters.length > end + AROUND ? "…" : ""}`,
      ] as DayMatch["found"],
    }];
  });
}
