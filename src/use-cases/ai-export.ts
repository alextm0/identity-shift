import { addDays, format } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { isPromiseScheduledForDay } from "@/lib/scoring";
import type {
  DailyLog, MonthlyReviewWithTypedFields, PlanningWithTypedFields, PromiseLog,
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
}

/** Until this day the form preselected energy 3, so a 3 may never have been chosen. */
const ENERGY_CHOSEN_SINCE = "2026-12-22";

export const AI_PROMPT = `This file is my own record of small experiments: what I promised, what I kept, and what I noticed. Help me see patterns I would miss.

1. Start with how much data there is. If fewer than 14 days are logged, say which patterns it is too early to call.
2. Tell me the three strongest patterns. For each, give the dates or counts behind it and say how sure you are.
3. Look at: weekdays, energy, blockers, what happens on the day after a miss, days I did not log, and the words I repeat in "proof" and "noticed".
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
export function buildAiExport(data: AiExportData): string {
  const { today } = data;
  const experiments = [...data.experiments].sort((a, b) => dayKey(a.startDate).localeCompare(dayKey(b.startDate)));
  const promises = experiments.flatMap((e) =>
    e.goals.flatMap((g) => g.promises.map((promise) => ({ promise, first: dayKey(e.startDate), last: dayKey(e.endDate) })))
  ).map((p, i) => ({ ...p, code: `P${i + 1}` }));
  const codeOf = new Map(promises.map((p) => [p.promise.id, p.code]));

  const logs = new Map(data.dailyLogs.map((l) => [dayKey(l.date), l]));
  const answers = new Map(data.promiseLogs.map((l) => [`${l.promiseId} ${dayKey(l.date)}`, l.completed]));

  // Every day an experiment ran, plus any other day with a log, up to today
  const days = new Set([...logs.keys()].filter((d) => d <= today));
  for (const e of experiments) {
    for (let d = new Date(`${dayKey(e.startDate)}T10:00:00Z`); dayKey(d) <= dayKey(e.endDate) && dayKey(d) <= today; d = addDays(d, 1)) {
      days.add(dayKey(d));
    }
  }
  const sortedDays = [...days].sort();
  const loggedCount = sortedDays.filter((d) => logs.has(d)).length;

  const out: string[] = [
    "# My experiment record",
    AI_PROMPT,
    "## How to read this",
    [
      `- Exported on ${today}. ${loggedCount} of ${sortedDays.length} days are logged${sortedDays.length ? `, from ${sortedDays[0]} to ${sortedDays[sortedDays.length - 1]}` : ""}.`,
      "- An experiment is “I will do X for Y weeks”. A promise is an action, and each day it is either kept or not.",
      "- `logged` = no means I did not open the app that day. That is unknown, not a miss.",
      "- P columns: 1 = kept, 0 = not kept, - = not due that day, empty = unknown.",
      "- For a “times a week” promise a 0 is not a miss. Count the 1s per week, Monday to Sunday.",
      "- energy is 1 (low) to 5 (high). Empty means I did not choose one.",
      ...(sortedDays.some((d) => d < ENERGY_CHOSEN_SINCE && logs.get(d)?.energy === 3)
        ? [`- Before ${ENERGY_CHOSEN_SINCE} the app preselected energy 3, so do not trust a 3 from those days.`]
        : []),
    ].join("\n"),
    "## Experiments",
  ];

  if (experiments.length === 0) out.push("None yet.");
  for (const e of experiments) {
    const state = e.decision ? `ended, decision: ${e.decision}` : e.active ? "running" : "ended, no decision recorded";
    out.push([
      `### ${line(e.name)}`,
      `${dayKey(e.startDate)} to ${dayKey(e.endDate)} (${state})`,
      ...(e.decisionNote ? [`What I learned: ${line(e.decisionNote)}`] : []),
      ...e.goals.flatMap((g) => [
        ...(g.goalText !== e.name ? [`Why: ${line(g.goalText)}`] : []),
        ...g.promises.map((p) => `- ${codeOf.get(p.id)}: ${line(p.text)} (${howOften(p)})`),
      ]),
    ].join("\n"));
  }

  out.push("## Day by day");
  if (sortedDays.length === 0) {
    out.push("Nothing logged yet.");
  } else {
    out.push(csv([
      ["date", "weekday", "logged", ...promises.map((p) => p.code), "energy", "blocker", "proof", "noticed", "note", "win", "drain", "sleep_hours"],
      ...sortedDays.map((day) => {
        const noon = new Date(`${day}T10:00:00Z`);
        const log = logs.get(day);
        const cells = promises.map(({ promise, first, last }) => {
          const answer = answers.get(`${promise.id} ${day}`);
          if (answer !== undefined) return answer ? 1 : 0;
          const due = day >= first && day <= last && (promise.type === "weekly" || isPromiseScheduledForDay(promise.scheduleDays, noon));
          return due ? "" : "-";
        });
        return [
          day, format(noon, "EEE"), log ? "yes" : "no", ...cells,
          log?.energy, log?.blockerTag, log?.proof, log?.noticed, log?.note, log?.win, log?.drain, log?.sleepHours,
        ];
      }),
    ]));
  }

  if (data.weeklyReviews.length > 0) {
    out.push("## Weekly reviews", csv([
      ["saved_on", "one_change_i_chose", "reason"],
      ...[...data.weeklyReviews]
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .map((r) => [new Date(r.createdAt).toISOString().slice(0, 10), words(r.oneChange), r.changeReason]),
    ]));
  }

  if (data.monthlyReviews.length > 0) {
    out.push("## Monthly reviews", csv([
      ["month", "my_rating_1_to_10", "record_shows_kept_percent", "was_i_who_i_want_to_be", "who_i_was", "next_change"],
      ...[...data.monthlyReviews].sort((a, b) => a.month.localeCompare(b.month)).map((r) => [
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
