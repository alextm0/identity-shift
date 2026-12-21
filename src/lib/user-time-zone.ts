import { cookies } from "next/headers";
import { resolveTimeZone, TIME_ZONE_COOKIE } from "@/lib/date-utils";

/** The time zone of the person making this request. Do not call inside unstable_cache. */
export async function getUserTimeZone(): Promise<string> {
    try {
        const raw = (await cookies()).get(TIME_ZONE_COOKIE)?.value;
        return resolveTimeZone(raw ? decodeURIComponent(raw) : undefined);
    } catch {
        return resolveTimeZone(undefined); // outside a request, e.g. in a script
    }
}
