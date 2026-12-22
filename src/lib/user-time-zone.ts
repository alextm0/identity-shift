import { cookies } from "next/headers";
import { subHours } from "date-fns";
import { getSettings } from "@/data-access/settings";
import { appNow, resolveTimeZone, TIME_ZONE_COOKIE } from "@/lib/date-utils";

/** The time zone of the person making this request. Do not call inside unstable_cache. */
export async function getUserTimeZone(): Promise<string> {
    try {
        const raw = (await cookies()).get(TIME_ZONE_COOKIE)?.value;
        return resolveTimeZone(raw ? decodeURIComponent(raw) : undefined);
    } catch {
        return resolveTimeZone(undefined); // outside a request, e.g. in a script
    }
}

/** Now on the person's own calendar: their time zone, and the hour at which their day begins. */
export async function getUserNow(userId: string): Promise<Date> {
    const [timeZone, { dayStartsAt }] = await Promise.all([getUserTimeZone(), getSettings(userId)]);
    return subHours(appNow(timeZone), dayStartsAt);
}
