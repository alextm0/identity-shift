import { format } from "date-fns";

/**
 * Utility to determine which years should be used for Annual Review and Planning
 * based on the current date.
 * 
 * Rules:
 * - From January to November: 
 *   - Review the previous year
 *   - Plan the current year
 * - In December:
 *   - Review the current year
 *   - Plan the next year
 */
export function getCurrentReviewAndPlanningYears(date: Date = new Date()) {
    const currentYear = date.getFullYear();
    const isDecember = date.getMonth() === 11;

    return {
        reviewYear: isDecember ? currentYear : currentYear - 1,
        planningYear: isDecember ? currentYear + 1 : currentYear,
    };
}

/** Used until the browser has told us its own time zone (and when it sends nonsense). */
export const DEFAULT_TIME_ZONE = "Europe/Bucharest";

/** Cookie the browser keeps up to date with its own time zone. */
export const TIME_ZONE_COOKIE = "tz";

export function resolveTimeZone(value: string | null | undefined): string {
    if (!value) return DEFAULT_TIME_ZONE;
    try {
        new Intl.DateTimeFormat("en-GB", { timeZone: value });
        return value;
    } catch {
        return DEFAULT_TIME_ZONE;
    }
}

/**
 * Current wall-clock time in `timeZone`, returned as a Date whose *local*
 * fields (getDate, getHours, ...) equal that wall-clock time in whatever
 * time zone the runtime uses. The server runs in UTC, so code that does
 * setHours(0,0,0,0), startOfWeek, getDay etc. then works on the person's day.
 * Use it for "what day is it for this person", not for timestamps.
 */
export function appNow(timeZone: string, now: Date = new Date()): Date {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hourCycle: "h23",
    }).formatToParts(now);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return new Date(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"), now.getMilliseconds());
}

/**
 * Stored days are midnight, so in a browser west of UTC they would show as the
 * day before. This moves a stored day to 10:00 UTC, which is the same calendar
 * day from Hawaii (UTC-10) to New Zealand in summer (UTC+13).
 * Values of 20:00 UTC or later are midnights saved by a machine east of UTC
 * and belong to the next day.
 */
export function stableDay(value: Date | string): Date {
    const d = new Date(value);
    const day = d.getUTCDate() + (d.getUTCHours() >= 20 ? 1 : 0);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), day, 10));
}

/** A stored day as YYYY-MM-DD. */
export function dayKey(value: Date | string): string {
    return stableDay(value).toISOString().slice(0, 10);
}

/** The person's calendar day, from appNow(), as a storable day. */
export function toStoredDay(local: Date): Date {
    return new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate(), 10));
}

/** "December 23, 2026" for a day written as YYYY-MM-DD. */
export const formatDay = (day: string, shape = "MMMM d, yyyy") => format(new Date(`${day}T00:00:00`), shape);
