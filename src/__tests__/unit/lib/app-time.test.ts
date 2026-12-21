import { describe, it, expect } from "vitest";
import { appNow, dayKey, DEFAULT_TIME_ZONE, resolveTimeZone, stableDay, toStoredDay } from "@/lib/date-utils";

const day = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

describe("appNow", () => {
    it("puts 00:30 in Romania on the new calendar day even when UTC is still the day before", () => {
        const d = appNow("Europe/Bucharest", new Date("2026-12-19T22:30:00Z"));
        expect(day(d)).toEqual([2026, 12, 20]);
        expect([d.getHours(), d.getMinutes()]).toEqual([0, 30]);
    });

    it("keeps 23:30 in Romania on the same calendar day", () => {
        const d = appNow("Europe/Bucharest", new Date("2026-12-20T21:30:00Z"));
        expect([d.getDate(), d.getHours()]).toEqual([20, 23]);
    });

    it("handles summer time (UTC+3)", () => {
        const d = appNow("Europe/Bucharest", new Date("2026-07-10T21:30:00Z"));
        expect([d.getMonth() + 1, d.getDate(), d.getHours()]).toEqual([7, 11, 0]);
    });

    it("gives each person their own day at the same moment", () => {
        const moment = new Date("2027-01-01T04:00:00Z");
        expect(day(appNow("America/Los_Angeles", moment))).toEqual([2026, 12, 31]);
        expect(day(appNow("Pacific/Auckland", moment))).toEqual([2027, 1, 1]);
    });
});

describe("resolveTimeZone", () => {
    it("accepts a real zone and falls back for anything else", () => {
        expect(resolveTimeZone("America/New_York")).toBe("America/New_York");
        for (const bad of [undefined, null, "", "Mars/Base", "<script>"]) {
            expect(resolveTimeZone(bad)).toBe(DEFAULT_TIME_ZONE);
        }
    });
});

describe("stored days", () => {
    const shown = (d: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);

    it.each(["Pacific/Honolulu", "America/Los_Angeles", "Europe/Bucharest", "Pacific/Auckland"])(
        "shows the same date in %s",
        (zone) => {
            expect(shown(stableDay("2027-01-10T00:00:00Z"), zone)).toBe("2027-01-10");
        }
    );

    it("reads a midnight saved by a computer in Romania as the day it meant", () => {
        expect(dayKey("2026-12-19T22:00:00Z")).toBe("2026-12-20");
    });

    it("stores the person's own day", () => {
        const local = appNow("America/Los_Angeles", new Date("2027-01-01T04:00:00Z"));
        expect(dayKey(toStoredDay(local))).toBe("2026-12-31");
    });
});
