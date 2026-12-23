import { addDays, endOfWeek } from "date-fns";
import { OneChangeOption } from "@/lib/enums";
import type { WeeklyReview } from "@/lib/types";
import type { DayPromise, DayRecord } from "./days";
import type { DayRange } from "@/lib/user-settings";
import { daysToWrite } from "./days-off";
import { localDay, localKey } from "./promise-days";

const HOUR = 60 * 60 * 1000;

/**
 * The Sunday a review belongs to, YYYY-MM-DD. Reviews are saved as that Sunday at 10:00 UTC. Older ones hold
 * the last minute of Sunday on the person's own clock, which may already be Monday in UTC.
 */
export const reviewWeek = (weekEndDate: Date | string) => new Date(new Date(weekEndDate).getTime() - 9 * HOUR).toISOString().slice(0, 10);

const sundayOf = (now: Date) => localKey(endOfWeek(now, { weekStartsOn: 1 }));
const shift = (key: string, days: number) => localKey(addDays(localDay(key), days));

type SavedReview = Pick<WeeklyReview, "weekEndDate" | "oneChange" | "changeText">;

/** Until Wednesday the week before can still be reviewed, when something was written in it. */
export function weekToReview(now: Date, reviews: SavedReview[], loggedDays: string[]): string {
  const thisSunday = sundayOf(now);
  const lastSunday = shift(thisSunday, -7);
  const early = [1, 2, 3].includes(now.getDay());
  const reviewed = reviews.some((review) => reviewWeek(review.weekEndDate) === lastSunday);
  const wrote = loggedDays.some((day) => day <= lastSunday && day > shift(lastSunday, -7));
  return early && !reviewed && wrote ? lastSunday : thisSunday;
}

const isChange = (review: SavedReview) => review.oneChange !== OneChangeOption.KEEP_SAME || Boolean(review.changeText?.trim());
const byWeek = <R extends SavedReview>(reviews: R[]) => [...reviews].sort((a, b) => reviewWeek(b.weekEndDate).localeCompare(reviewWeek(a.weekEndDate)));

/**
 * The change chosen in the latest review, for as long as its week lasts. A week that is reviewed while it is
 * still running hands its change on only when it ends.
 */
export function changeThisWeek<R extends SavedReview>(reviews: R[], now: Date): R | null {
  const latest = byWeek(reviews).find((review) => reviewWeek(review.weekEndDate) <= localKey(now));
  if (!latest || !isChange(latest)) return null;
  return reviewWeek(latest.weekEndDate) >= shift(sundayOf(now), -7) ? latest : null;
}

/** The change that a review has to look back at: the one chosen before that week, at most two weeks ago. */
export function changeBefore<R extends SavedReview>(reviews: R[], week: string): R | null {
  const before = byWeek(reviews).find((review) => reviewWeek(review.weekEndDate) < week);
  return before && isChange(before) && reviewWeek(before.weekEndDate) >= shift(week, -14) ? before : null;
}

/** On Sunday, and until the week before is reviewed on the next days, Today offers the review. */
export function isReviewDue(now: Date, reviews: SavedReview[], loggedDays: string[]): boolean {
  const week = weekToReview(now, reviews, loggedDays);
  if (week !== sundayOf(now)) return true;
  return now.getDay() === 0
    && !reviews.some((review) => reviewWeek(review.weekEndDate) === week)
    && loggedDays.some((day) => day > shift(week, -7) && day <= week);
}

export interface WeekPromise extends Pick<DayPromise, "id" | "text" | "avoid" | "color"> {
  days: { key: string; state: DayPromise["state"] | "off" }[];
}

/** Monday to Sunday of one week, with each promise as a row. */
export function weekOf(all: DayRecord[], week: string, today: string, daysOff: DayRange[] = []) {
  const whole = Array.from({ length: 7 }, (_, i) => shift(week, i - 6));
  const keys = whole.filter((key) => key <= today);
  const days = keys.flatMap((key) => all.find((day) => day.key === key) ?? []);
  const promises = new Map<string, WeekPromise>();
  for (const day of days) {
    // One that went on in a new experiment stays one row, and looks as it does now
    for (const { id, same, text, avoid, color } of day.promises) promises.set(same, { id, text, avoid, color, days: [] });
  }
  for (const [same, promise] of promises) {
    promise.days = keys.map((key) => ({
      key, state: days.find((day) => day.key === key)?.promises.find((p) => p.same === same)?.state ?? "off",
    }));
  }
  const energies = days.flatMap((day) => day.energy ?? []);
  return {
    days,
    promises: [...promises.values()],
    daysLogged: days.filter((day) => day.logged).length,
    /** Seven, without the days off on which nothing was written. */
    daysToLog: daysToWrite(whole, daysOff, new Set(days.filter((day) => day.logged).map((day) => day.key))),
    energy: energies.length > 0 ? energies.reduce((a, b) => a + b, 0) / energies.length : null,
  };
}

/**
 * Whether a saved line is still the one the app wrote, whatever the count was then. Such a line is written
 * again when the review changes. One the person touched stays.
 */
export function isFirstShareLine(line: string, change: string | null): boolean {
  const next = change ? ` (This|Next) week: ${change.replace(/[.!]+$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.` : "";
  return new RegExp(`^((This|Last) week I kept \\d+ of \\d+ promises\\.|I looked back at my week\\.)${next}$`).test(line);
}

/** A first version of the line to send. The person changes it as they like. */
export function firstShareLine({ kept, target, change, isOver }: { kept: number; target: number; change: string | null; isOver: boolean }): string {
  const record = target > 0 ? `${isOver ? "Last" : "This"} week I kept ${kept} of ${target} promises.` : "I looked back at my week.";
  return change ? `${record} ${isOver ? "This" : "Next"} week: ${change.replace(/[.!]+$/, "")}.` : record;
}
