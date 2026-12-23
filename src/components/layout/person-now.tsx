"use client";

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { subHours } from "date-fns";

interface PersonClock {
  /** The person's own time when the server drew the page, without a zone: 2026-12-23T00:40:00 */
  drawnAt: string;
  /** The hour at which their day begins. */
  dayStartsAt: number;
}

const Clock = createContext<PersonClock | null>(null);

export function PersonClockProvider({ drawnAt, dayStartsAt, children }: PersonClock & { children: ReactNode }) {
  const clock = useMemo(() => ({ drawnAt, dayStartsAt }), [drawnAt, dayStartsAt]);
  return <Clock.Provider value={clock}>{children}</Clock.Provider>;
}

const never = () => () => {};

/**
 * Now, on the person's own calendar: at 1 in the morning it can still be yesterday.
 * A page that arrives from the server starts with the server's answer, because the server has another clock.
 * Stays the same while the page is open.
 */
export function usePersonNow() {
  const clock = useContext(Clock);
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return useMemo(
    () => (clock && !inBrowser ? new Date(clock.drawnAt) : subHours(new Date(), clock?.dayStartsAt ?? 0)),
    [clock, inBrowser]
  );
}

/** The hour at which the person's day begins. */
export const useDayStart = () => useContext(Clock)?.dayStartsAt ?? 0;
