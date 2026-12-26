import { addDays, addWeeks, startOfWeek } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { isDayOff } from "@/use-cases/days-off";
import { keptTotal } from "@/use-cases/kept-total";
import { isOwedOn, localDay, localKey } from "@/use-cases/promise-days";
import { keptOf, samePromises } from "@/use-cases/streaks";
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
    /** The part of life it belongs to. */
    category?: string;
    /** What was written about it when the plan was made. */
    why?: string;
}

/** Goals an experiment can serve, newest plan first. */
export function goalChoices(plans: (PlanningWithTypedFields | null | undefined)[]): GoalChoice[] {
    const seen = new Set<string>();
    return plans.flatMap((plan) =>
        // A goal that was taken over into the next plan keeps its id, and is one choice
        yearGoals(plan).filter((goal) => !seen.has(goal.id) && seen.add(goal.id)).map((goal) => ({
            id: goal.id,
            text: goal.text,
            year: plan!.year,
            category: goal.category || undefined,
            why: (goal as Partial<AnnualGoal>).whyMatters?.trim() || undefined,
        }))
    );
}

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

/** Everything the record says about one calendar year. */
export function buildYearRecord({ year, today, sprints, logs, promiseLogs }: YearInput) {
    const first = new Date(year, 0, 1);
    const last = new Date(year, 11, 31);
    const todayKey = localKey(today);
    const until = localKey(last) < todayKey ? last : new Date(today.getFullYear(), today.getMonth(), today.getDate());

    const all = sprints.filter((s) => localDay(s.startDate) <= last);
    const inYear = all.filter((s) => localDay(s.endDate) >= first);
    const partsOf = (sprint: SprintWithDetails) => sprint.goals.flatMap((goal) => goal.promises.map((promise) => ({ promise, sprint })));
    const keptOn = keptOf(all.flatMap(partsOf), promiseLogs);

    const logged = new Set(logs.map((l) => dayKey(l.date)));
    const winOn = new Map(logs.map((l) => [dayKey(l.date), l.win?.trim() || null]));
    const promises = samePromises(inYear.flatMap(partsOf));

    const days: YearDay[] = [];
    for (let date = first; date <= last; date = addDays(date, 1)) {
        const key = localKey(date);
        const ran = (s: SprintWithDetails) => dayKey(s.startDate) <= key && dayKey(s.endDate) >= key;
        const isRunning = inYear.some(ran);
        const off = isDayOff(sprints[0]?.daysOff, key);
        let kept = 0;
        let planned = 0;
        for (const same of isRunning ? promises : []) {
            const due = same.some(({ promise, sprint }) => isOwedOn(promise, sprint, date));
            const done = same.some(({ promise, sprint }) => ran(sprint) && keptOn.get(promise.id)?.has(key));
            // A weekly promise is never owed on one day and nothing is on a day off, but keeping it still counts for that day
            const counts = due || (done && (off || same[0].promise.type === "weekly"));
            if (counts) planned += 1;
            if (counts && done) kept += 1;
        }
        days.push({
            key,
            state: key > todayKey ? "future" : logged.has(key) ? "logged" : isRunning && key < todayKey && !off ? "missed" : "outside",
            ratio: planned > 0 ? kept / planned : 0,
            win: winOn.get(key) ?? null,
        });
    }

    const recordOf = (parts: { sprint: (typeof all)[number]; promises: SprintPromise[] }[], since: Date): GoalRecord => {
        const starts = parts.map((p) => localDay(p.sprint.startDate)).map((start) => (start < since ? since : start)).filter((d) => d <= until);
        const owing = parts.flatMap(({ sprint, promises }) => promises.map((promise) => ({ promise, sprint })));
        const weeks: WeekKept[] = [];
        if (starts.length > 0) {
            const from = new Date(Math.min(...starts.map((d) => d.getTime())));
            for (let monday = startOfWeek(from, { weekStartsOn: 1 }); monday <= until; monday = addWeeks(monday, 1)) {
                const start = monday < since ? since : monday;
                const sunday = addDays(monday, 6);
                const end = sunday > until ? until : sunday;
                const { kept, target } = keptTotal(owing, keptOn, start, end);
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
