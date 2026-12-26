import { addDays, format } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { daysKept } from "@/use-cases/bet";
import { buildDays, latest } from "@/use-cases/days";
import { experimentRecord, questionOf } from "@/use-cases/experiment-record";
import { goalChoices } from "@/use-cases/year";
import { isPromiseScheduledForDay } from "@/lib/scoring";
import { isAvoid, isThere } from "./commitments";
import { isDayOff } from "./days-off";
import { groupOf } from "./feeling-statistics";
import { GROUP_LABELS } from "./import/feelings";
import { localDay } from "./promise-days";
import { sameKey } from "./streaks";
import { reviewWeek } from "./week-review";
import type {
  DailyLog, Feeling, HabitDay, MonthlyReviewWithTypedFields, PlanningWithTypedFields, PromiseLog,
  SprintPromise, SprintWithDetails, WeeklyReview, YearlyReviewWithTypedFields,
} from "@/lib/types";

export interface AiExportData {
  today: string; // the person's own day, YYYY-MM-DD
  experiments: SprintWithDetails[];
  dailyLogs: DailyLog[];
  promiseLogs: PromiseLog[];
  weeklyReviews: WeeklyReview[];
  monthlyReviews: MonthlyReviewWithTypedFields[];
  plans: PlanningWithTypedFields[];
  yearlyReviews: YearlyReviewWithTypedFields[];
  feelings: Feeling[];
  habitDays: HabitDay[];
  /** How much was counted on a day, for promises with a target. */
  amounts?: { promiseId: string; date: Date; amount: number }[];
  /** Comments on a promise for one day. */
  notes?: { promiseId: string; date: Date; text: string }[];
}

/** Until this day the form preselected energy 3, so a 3 may never have been chosen. */
const ENERGY_CHOSEN_SINCE = "2026-12-22";

export interface AiExportOptions {
  /** Leave out what happened before this day, YYYY-MM-DD. */
  from?: string;
  /** What the person wrote in other apps, and who, where and what was tagged there. Off unless they ask for it. */
  withJournal?: boolean;
}

export const AI_PROMPT = `This file is my own record of small experiments: what I promised, what I kept, and what I noticed. Help me see patterns I would miss.

1. Start with how much data there is. If fewer than 14 days are logged, say which patterns it is too early to call.
2. Tell me the three strongest patterns. For each, give the dates or counts behind it and say how sure you are.
3. Look at: weekdays, energy, blockers, what happens on the day after a miss, days I did not log, how I felt and slept, and the words I repeat in "proof" and "noticed".
4. Point out where what I say does not match what I did.
5. End with one thing to test in my next experiment, and one question for me.

A pattern is not a cause, so say when you are guessing. Do not praise me without evidence. Do not write me a new plan.`;

type Cell = string | number | null | undefined;

function csv(rows: Cell[][]): string {
  const cell = (value: Cell) => {
    const text = value == null ? "" : String(value).replace(/\s*\r?\n\s*/g, " / ");
    return /[",]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return ["```csv", ...rows.map((row) => row.map(cell).join(",")), "```"].join("\n");
}

const line = (text: string) => text.replace(/\s*\r?\n\s*/g, " / ");
const words = (token: string | null | undefined) => (token ? token.replace(/_/g, " ").toLowerCase() : "");
const howOften = (p: SprintPromise) =>
  p.type === "weekly" ? `${p.weeklyTarget ?? 3} times a week`
    : !p.scheduleDays?.length || p.scheduleDays.length === 7 ? "every day"
      : `on ${p.scheduleDays.map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]).join(", ")}`;

function pairs(record: Record<string, string | number> | null | undefined): string {
  return Object.entries(record ?? {})
    .filter(([, v]) => v !== "" && v != null)
    .map(([k, v]) => `${words(k)}: ${typeof v === "string" ? line(v) : v}`)
    .join("; ");
}

/** The whole record as one Markdown file written for an AI to read. Holds no name, email or signature. */
export function buildAiExport(data: AiExportData, { from = "", withJournal = false }: AiExportOptions = {}): string {
  const { today } = data;
  // For the question and the bet of each experiment
  const record = buildDays({ today: data.today, sprints: data.experiments, logs: data.dailyLogs, marks: data.promiseLogs, feelings: [], habitDays: [] });
  const yearGoalTexts = goalChoices(data.plans).map((goal) => goal.text);
  const experiments = data.experiments.filter((e) => dayKey(e.endDate) >= from).sort((a, b) => dayKey(a.startDate).localeCompare(dayKey(b.startDate)));
  const promises = experiments.flatMap((e) =>
    e.goals.flatMap((g) => g.promises.map((promise) => ({ promise, first: dayKey(e.startDate), last: dayKey(e.endDate) })))
  ).map((p, i) => ({ ...p, code: `P${i + 1}` }));
  const sameOf = new Map<string, typeof promises>();
  for (const one of promises) sameOf.set(sameKey(one.promise), [...(sameOf.get(sameKey(one.promise)) ?? []), one]);
  const codeOf = new Map(promises.map((p) => [p.promise.id, p.code]));
  const wentOn = [...sameOf.values()].filter((same) => same.length > 1).map((same) => same.map((p) => p.code).join(" and "));

  const logs = new Map(data.dailyLogs.map((l) => [dayKey(l.date), l] as const).filter(([day]) => day >= from));
  const feelings = data.feelings.filter((row) => row.day >= from && row.day <= today).sort((a, b) => a.at.localeCompare(b.at));
  const habitDays = data.habitDays.filter((row) => row.day >= from && row.day <= today);
  const checkIns = new Map<string, Feeling[]>();
  for (const row of feelings) checkIns.set(row.day, [...(checkIns.get(row.day) ?? []), row]);
  const answers = new Map(data.promiseLogs.map((l) => [`${l.promiseId} ${dayKey(l.date)}`, l.completed]));

  // Every day an experiment ran, plus any other day with something on it, up to today
  const days = new Set([...logs.keys(), ...checkIns.keys()].filter((d) => d <= today));
  for (const e of experiments) {
    for (let d = new Date(`${dayKey(e.startDate)}T10:00:00Z`); dayKey(d) <= dayKey(e.endDate) && dayKey(d) <= today; d = addDays(d, 1)) {
      if (dayKey(d) >= from) days.add(dayKey(d));
    }
  }
  const sortedDays = [...days].sort();
  const loggedCount = sortedDays.filter((d) => logs.has(d)).length;

  const lastOf = (day: string, field: "sleepHours" | "exerciseMin" | "meditationMin") =>
    latest(checkIns.get(day)?.map((row) => row[field]) ?? []);

  // Days I chose not to count, as far as this file goes
  const daysOff = (experiments[0]?.daysOff ?? []).filter((range) => range.from <= today && range.to >= (sortedDays[0] ?? today));

  const out: string[] = [
    "# My experiment record",
    AI_PROMPT,
    "## How to read this",
    [
      `- Exported on ${today}. ${loggedCount} of ${sortedDays.length} days are logged${sortedDays.length ? `, from ${sortedDays[0]} to ${sortedDays[sortedDays.length - 1]}` : ""}.`,
      "- An experiment is “I will do X for Y weeks”. A promise is an action, and each day it is either kept or not.",
      "- `logged` = no means I wrote nothing that day. What I owed then still counts as missed.",
      "- P columns: 1 = kept, 0 = not kept, - = not due that day, empty = not answered.",
      "- For a “times a week” promise a 0 is not a miss. Count the 1s per week, Monday to Sunday.",
      ...(wentOn.length > 0
        ? [`- Some columns are one promise that went on: ${wentOn.join("; ")}. Count each of these together.`] : []),
      ...(promises.some((p) => isAvoid(p.promise))
        ? ["- Some promises are about something to avoid. There, 1 = it did not happen and 0 = it happened."] : []),
      ...(daysOff.length > 0
        ? [`- Days off, on which I owed nothing: ${daysOff.map((range) => (range.from === range.to ? range.from : `${range.from} to ${range.to}`)).join(", ")}.`] : []),
      ...(from ? [`- Days, check-ins and reviews from before ${from} are left out. Yearly reviews and plans are all here.`] : []),
      ...(feelings.length > 0
        ? [`- felt holds the words I picked in How We Feel, ${feelings.length} check-ins in all. Some sleep hours come from there too.`] : []),
      "- energy is 1 (low) to 5 (high). Empty means I did not choose one.",
      ...(sortedDays.some((d) => logs.get(d)?.win) ? ["- win is the one good thing I chose to remember from that day."] : []),
      ...(sortedDays.some((d) => d < ENERGY_CHOSEN_SINCE && logs.get(d)?.energy === 3)
        ? [`- Before ${ENERGY_CHOSEN_SINCE} the app preselected energy 3, so do not trust a 3 from those days.`]
        : []),
    ].join("\n"),
    "## Experiments",
  ];

  if (experiments.length === 0) out.push("None yet.");
  for (const e of experiments) {
    const state = e.decision ? `ended, decision: ${e.decision}` : e.active ? "running" : "ended, no decision recorded";
    const question = questionOf(e, yearGoalTexts);
    const goalTexts = [...new Set(e.goals.map((g) => g.goalText).filter((text) => text !== e.name && text !== question))];
    out.push([
      `### ${line(e.name)}`,
      `${dayKey(e.startDate)} to ${dayKey(e.endDate)} (${state})`,
      ...(question ? [`What I wanted to find out: ${line(question)}`] : []),
      ...(e.betDays != null ? [`My bet: ${e.betDays} days kept. ${e.active ? "So far" : "Kept"}: ${daysKept(experimentRecord(e, record, data.today))}.`] : []),
      ...(e.decisionNote ? [`What I learned: ${line(e.decisionNote)}`] : []),
      ...goalTexts.map((text) => `Why: ${line(text)}`),
      ...e.goals.flatMap((g) => [
        ...g.promises.map((p) => `- ${codeOf.get(p.id)}: ${line(p.text)} (${[isAvoid(p) && "to avoid", howOften(p), p.cue && line(p.cue), p.startsOn && `added on ${p.startsOn}`, p.archivedOn && `archived, not owed from ${p.archivedOn} on`, p.skippedOn && `skipped on ${p.skippedOn}, when I ended the experiment`].filter(Boolean).join(", ")})`),
      ]),
    ].join("\n"));
  }

  out.push("## Day by day");
  if (sortedDays.length === 0) {
    out.push("Nothing logged yet.");
  } else {
    out.push(csv([
      ["date", "weekday", "logged", ...promises.map((p) => p.code), "energy", "blocker", "proof", "noticed", "note", "win", "drain", "sleep_hours", ...(feelings.length > 0 ? ["felt", "exercise_min", "meditation_min"] : [])],
      ...sortedDays.map((day) => {
        const date = localDay(day);
        const log = logs.get(day);
        const cells = promises.map((one) => {
          const { promise } = one;
          const answer = answers.get(`${promise.id} ${day}`);
          const off = isDayOff(daysOff, day);
          const same = sameOf.get(sameKey(promise))!;
          // It happened, whatever the other experiment of that day says
          if (answer && isAvoid(promise) && same.some((p) => answers.get(`${p.promise.id} ${day}`) === false)) return "-";
          if (answer !== undefined && (answer || !off || isAvoid(promise))) return answer ? 1 : 0;
          const isDue = (p: typeof promises[number]) => !off && isThere(p.promise, day) && day >= p.first && day <= p.last
            && (p.promise.type === "weekly" || isPromiseScheduledForDay(p.promise.scheduleDays, date));
          // On a day that two experiments share it was owed once: by the one that has an answer, else by the newer one
          if (!isDue(one) || same.some((p) => p !== one && answers.has(`${p.promise.id} ${day}`)) || same.slice(same.indexOf(one) + 1).some(isDue)) return "-";
          // What was owed on a past day and not kept was missed, written or not. Only a mark says that a thing to avoid happened
          return day < today && promise.type !== "weekly" && !isAvoid(promise) ? 0 : "";
        });
        return [
          day, format(date, "EEE"), log ? "yes" : "no", ...cells,
          log?.energy, log?.blockerTag, log?.proof, log?.noticed, log?.note, log?.win, log?.drain, log?.sleepHours ?? lastOf(day, "sleepHours"),
          ...(feelings.length > 0 ? [
            [...new Set((checkIns.get(day) ?? []).flatMap((row) => row.feelings))].join("; "), lastOf(day, "exerciseMin"), lastOf(day, "meditationMin"),
          ] : []),
        ];
      }),
    ]));
  }

  const counted = (data.amounts ?? [])
    .map((a) => ({ day: dayKey(a.date), code: codeOf.get(a.promiseId), amount: a.amount, promise: promises.find((p) => p.promise.id === a.promiseId)?.promise }))
    .filter((a) => a.code && a.day >= from)
    .sort((a, b) => a.day.localeCompare(b.day) || a.code!.localeCompare(b.code!));
  if (counted.length > 0) {
    out.push("## Amounts", "What I counted, also on days that stayed short of the target.", csv([
      ["date", "promise", "amount", "target", "unit"],
      ...counted.map((a) => [a.day, a.code, a.amount, a.promise?.target, a.promise?.unit]),
    ]));
  }

  const comments = (data.notes ?? [])
    .map((note) => ({ day: dayKey(note.date), code: codeOf.get(note.promiseId), text: note.text }))
    .filter((note) => note.code && note.day >= from)
    .sort((a, b) => a.day.localeCompare(b.day) || a.code!.localeCompare(b.code!));
  if (comments.length > 0) {
    out.push("## Comments on single promises", csv([["date", "promise", "comment"], ...comments.map((note) => [note.day, note.code, note.text])]));
  }

  if (feelings.length > 0) {
    out.push("## Check-ins from How We Feel", csv([
      ["date", "time", "felt", "group", ...(withJournal ? ["with", "at", "during", "what_i_wrote"] : [])],
      ...feelings.map((row) => {
        const group = groupOf(row.feelings);
        return [
          row.day, row.at.slice(11, 16), row.feelings.join("; "), group ? GROUP_LABELS[group].toLowerCase() : "not sorted",
          ...(withJournal ? [row.people?.join("; "), row.places?.join("; "), row.events?.join("; "), row.note] : []),
        ];
      }),
    ]));
  }

  if (habitDays.length > 0) {
    out.push("## Habits from Grit", "Only days I marked myself. A day that is not here is unknown.", csv([
      ["date", "habit", "answer", "amount", "goal", "unit", ...(withJournal ? ["what_i_wrote"] : [])],
      ...habitDays.map((row) => [
        row.day, row.kind === "avoid" ? `${row.habit} (to avoid)` : row.habit, row.state, row.amount, row.goal, row.unit, ...(withJournal ? [row.note] : []),
      ]),
    ]));
  }

  const weeklyReviews = data.weeklyReviews.map((review) => ({ ...review, week: reviewWeek(review.weekEndDate) }))
    .filter((review) => review.week >= from).sort((a, b) => a.week.localeCompare(b.week));
  if (weeklyReviews.length > 0) {
    out.push("## Weekly reviews", csv([
      ["week_ending", "one_change_i_chose", "in_my_words", "did_the_change_before_happen"],
      ...weeklyReviews.map((r) => [r.week, words(r.oneChange), r.changeText ?? r.changeReason, r.lastChange]),
    ]));
  }

  const monthlyReviews = data.monthlyReviews.filter((review) => review.month >= from.slice(0, 7));
  if (monthlyReviews.length > 0) {
    out.push("## Monthly reviews", csv([
      ["month", "my_rating_1_to_10", "record_shows_kept_percent", "was_i_who_i_want_to_be", "who_i_was", "next_change"],
      ...monthlyReviews.sort((a, b) => a.month.localeCompare(b.month)).map((r) => [
        r.month, r.perceivedProgress?.overall,
        r.actualProgress?.progressRatio == null ? "" : Math.round(r.actualProgress.progressRatio * 100),
        words(r.desiredIdentity), r.whoWereYou, words(r.oneChange),
      ]),
    ]));
  }

  for (const r of [...data.yearlyReviews].sort((a, b) => a.year - b.year)) {
    const rows = [
      ["Life areas, 1 to 10", pairs(r.wheelRatings)],
      ["Wins", (r.wins ?? []).filter(Boolean).map(line).join("; ")],
      ["Working", pairs(r.wheelWins)],
      ["Missing", pairs(r.wheelGaps)],
      ["Other", r.otherDetails ? line(r.otherDetails) : ""],
    ].filter(([, v]) => v);
    if (rows.length) out.push(`## Year in review: ${r.year}`, rows.map(([k, v]) => `- ${k}: ${v}`).join("\n"));
  }

  for (const p of [...data.plans].sort((a, b) => a.year - b.year)) {
    const rows = [
      ["Who I want to be", p.futureIdentity ? line(p.futureIdentity) : ""],
      ...(p.annualGoals ?? []).map((g) => [
        "Goal", [g.text, g.definitionOfDone && `done when: ${g.definitionOfDone}`, g.whyMatters && `why: ${g.whyMatters}`].filter(Boolean).map((t) => line(String(t))).join(". "),
      ]),
      ["I refuse to", (p.antiGoals ?? []).map((a) => line(a.text)).filter(Boolean).join("; ")],
      ["Target for life areas, 1 to 10", pairs(p.targetWheelOfLife)],
    ].filter(([, v]) => v);
    if (rows.length) out.push(`## Plan for ${p.year}`, rows.map(([k, v]) => `- ${k}: ${v}`).join("\n"));
  }

  return out.join("\n\n") + "\n";
}
