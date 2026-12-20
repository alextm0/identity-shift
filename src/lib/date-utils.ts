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

/**
 * The app's own timezone. The server (e.g. Vercel) runs in UTC, so "today" must
 * not come from the server clock: a log made at 00:30 in Romania would land on
 * yesterday. Single-user app, so one fixed zone is enough.
 */
export const APP_TIMEZONE = "Europe/Bucharest";

/**
 * Current wall-clock time in APP_TIMEZONE, returned as a Date whose *local*
 * fields (getDate, getHours, ...) equal that wall-clock time in whatever
 * timezone the runtime uses. Existing code that does setHours(0,0,0,0),
 * startOfWeek, getDay etc. then works on the right calendar day.
 * Use it for "what day is it for the user" on the server, not for timestamps.
 */
export function appNow(now: Date = new Date()): Date {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: APP_TIMEZONE,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hourCycle: "h23",
    }).formatToParts(now);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return new Date(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"), now.getMilliseconds());
}
