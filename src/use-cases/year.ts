import { addDays, addWeeks, startOfWeek } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { isDayOff } from "@/use-cases/days-off";
import { commitmentOverRange, isThere } from "@/use-cases/commitments";
import type { DailyLog, PlanningWithTypedFields, PromiseLog, SprintPromise, SprintWithDetails } from "@/lib/types";
import type { AnnualGoal, DraftAnnualGoal, SimplifiedGoal } from "@/lib/validators";

export type YearGoal = Pick<DraftAnnualGoal, "id" | "text" | "category"> &
    Partial<Pick<DraftAnnualGoal, "definitionOfDone" | "whyMatters" | "outcome">>;

type PlanGoals = Pick<PlanningWithTypedFields, "goals" | "activeGoals" | "annualGoalIds" | "annualGoals">;

/** The goals chosen for the year. Plans from before the goal details step only have ids. */
export function yearGoals(plan: PlanGoals | null | undefined): (AnnualGoal | SimplifiedGoal)[] {
    if (!plan) return [];
    if (plan.annualGoals?.length) return plan.annualGoals;
    const chosen = plan.annualGoalIds ?? [];
    return (plan.goals ?? plan.activeGoals ?? []).filter(
        (g) => chosen.includes(g.id) || (g as SimplifiedGoal & { isAnnualGoal?: boolean }).isAnnualGoal === true
    );
}

export interface GoalChoice {
    id: string;
    text: string;
    year: number;
    /** What was written about it when the plan was made. */
    why?: string;
}

/** Goals an experiment can serve, newest plan first. */
export function goalChoices(plans: (PlanningWithTypedFields | null | undefined)[]): GoalChoice[] {
    return plans.flatMap((plan) =>
        yearGoals(plan).map((goal) => ({
            id: goal.id,
            text: goal.text,
            year: plan!.year,
            why: (goal as Partial<AnnualGoal>).whyMatters?.trim() || undefined,
        }))
    );
}

/** A stored day as a local date, so date-fns counts in the same calendar everywhere. */
const localDay = (value: Date | string) => new Date(`${dayKey(value)}T00:00:00`);
const localKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export type DayState = "outside" | "missed" | "logged" | "future";

export interface YearDay {
    key: string;
    state: DayState;
    /** Part of the day's promises that was kept, from 0 to 1. */
    ratio: number;
    win: string | null;
}

export interface WeekKept {
    /** The Monday, as YYYY-MM-DD. */
    week: string;
    kept: number;
    target: number;
}

export interface GoalRecord {
    kept: number;
    target: number;
    weeks: WeekKept[];
    experiments: { id: string; name: string; active: boolean }[];
}

interface YearInput {
    year: number;
    /** The person's own day, from appNow(). */
    today: Date;
    sprints: SprintWithDetails[];
    logs: Pick<DailyLog, "date" | "win">[];
    promiseLogs: Pick<PromiseLog, "promiseId" | "date" | "completed">[];
}

const isDue = (promise: SprintPromise, date: Date) =>
    promise.type !== "weekly" && isThere(promise, localKey(date)) && (!promise.scheduleDays?.length || promise.scheduleDays.includes(date.getDay()));

/** Everything the record says about one calendar year. */
export function buildYearRecord({ year, today, sprints, logs, promiseLogs }: YearInput) {
    const first = new Date(year, 0, 1);
    const last = new Date(year, 11, 31);
    const todayKey = localKey(today);
    const until = localKey(last) < todayKey ? last : new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const all = sprints
        .map((s) => ({ ...s, startDate: localDay(s.startDate), endDate: localDay(s.endDate) }))
        .filter((s) => s.startDate <= last);
    const inYear = all.filter((s) => s.endDate >= first);

    const logged = new Set(logs.map((l) => dayKey(l.date)));
    const winOn = new Map(logs.map((l) => [dayKey(l.date), l.win?.trim() || null]));
    const keptOn = new Map<string, Set<string>>();
    for (const log of promiseLogs) {
        if (!log.completed) continue;
        const key = dayKey(log.date);
        if (!keptOn.has(log.promiseId)) keptOn.set(log.promiseId, new Set());
        keptOn.get(log.promiseId)!.add(key);
    }

    const days: YearDay[] = [];
    for (let date = first; date <= last; date = addDays(date, 1)) {
        const key = localKey(date);
        const running = inYear.filter((s) => s.startDate <= date && s.endDate >= date);
        const promises = running.flatMap((s) => s.goals.flatMap((g) => g.promises));
        const off = isDayOff(sprints[0]?.daysOff, key);
        const due = off ? [] : promises.filter((p) => isDue(p, date));
        // A weekly promise is never owed on one day and nothing is on a day off, but keeping it still counts for that day
        const extra = promises.filter((p) => (off || p.type === "weekly") && keptOn.get(p.id)?.has(key)).length;
        const kept = due.filter((p) => keptOn.get(p.id)?.has(key)).length + extra;
        const planned = due.length + extra;
        days.push({
            key,
            state: key > todayKey ? "future" : logged.has(key) ? "logged" : running.length > 0 && key < todayKey && !off ? "missed" : "outside",
            ratio: planned > 0 ? kept / planned : 0,
            win: winOn.get(key) ?? null,
        });
    }

    const recordOf = (parts: { sprint: (typeof all)[number]; promises: SprintPromise[] }[], since: Date): GoalRecord => {
        const starts = parts.map((p) => (p.sprint.startDate < since ? since : p.sprint.startDate)).filter((d) => d <= until);
        const weeks: WeekKept[] = [];
        if (starts.length > 0) {
            const from = new Date(Math.min(...starts.map((d) => d.getTime())));
            for (let monday = startOfWeek(from, { weekStartsOn: 1 }); monday <= until; monday = addWeeks(monday, 1)) {
                const start = monday < since ? since : monday;
                const sunday = addDays(monday, 6);
                const end = sunday > until ? until : sunday;
                let kept = 0;
                let target = 0;
                for (const { sprint, promises } of parts) {
                    for (const promise of promises) {
                        const owed = commitmentOverRange(promise, start, end, sprint);
                        const done = [...(keptOn.get(promise.id) ?? [])].filter((k) => k >= localKey(start) && k <= localKey(end)).length;
                        target += owed;
                        kept += Math.min(done, owed); // more than promised does not hide a missed week
                    }
                }
                weeks.push({ week: localKey(monday), kept, target });
            }
        }
        const seen = new Map(parts.map(({ sprint: s }) => [s.id, { id: s.id, name: s.name, active: s.active }]));
        return {
            kept: weeks.reduce((n, w) => n + w.kept, 0),
            target: weeks.reduce((n, w) => n + w.target, 0),
            weeks,
            experiments: [...seen.values()],
        };
    };

    // Work on next year's goals often starts in December, so a goal keeps its record from before its year
    const goalParts = new Map<string, { sprint: (typeof all)[number]; promises: SprintPromise[] }[]>();
    for (const sprint of all) {
        for (const goal of sprint.goals) {
            goalParts.set(goal.goalId, [...(goalParts.get(goal.goalId) ?? []), { sprint, promises: goal.promises }]);
        }
    }

    return {
        days,
        daysLogged: days.filter((d) => d.state === "logged").length,
        daysMissed: days.filter((d) => d.state === "missed").length,
        total: recordOf(inYear.map((sprint) => ({ sprint, promises: sprint.goals.flatMap((g) => g.promises) })), first),
        byGoal: Object.fromEntries([...goalParts].map(([goalId, parts]) => [goalId, recordOf(parts, new Date(0))])) as Record<string, GoalRecord>,
    };
}

export type YearRecord = ReturnType<typeof buildYearRecord>;

/** One of the person's own reasons, a different one each day. */
export function wordsForToday(goals: GoalChoice[], today: Date): GoalChoice | null {
    const withWords = goals.filter((g) => g.why);
    return withWords.length > 0 ? withWords[today.getDate() % withWords.length] : null;
}
