/**
 * A timer counts from the moment it was started, so a locked phone or a closed app loses nothing:
 * whatever happens in between, the time is worked out from the clock.
 */
export interface FocusTimer {
  /** The promise it counts for. */
  id: string;
  /** Its words, for when it is no longer on Today. */
  label?: string;
  /** Set once it has ended: the whole minutes that ran. It stays until they are saved. */
  done?: number;
  /** The person's day it was started on, YYYY-MM-DD */
  day: string;
  /** What was already done that day when it started, in minutes. */
  before: number;
  /** How long it runs. */
  minutes: number;
  startedAt: number;
  pausedAt: number | null;
  /** How long it has stood still, all pauses together. */
  pausedMs: number;
}

export const startTimer = (id: string, day: string, before: number, target: number, now: number, label?: string): FocusTimer =>
  ({ id, label, day, before, minutes: target - before > 0 ? target - before : target, startedAt: now, pausedAt: null, pausedMs: 0 });

export const elapsedMs = (timer: FocusTimer, now: number) =>
  Math.max(0, Math.min(timer.minutes * 60_000, (timer.pausedAt ?? now) - timer.startedAt - timer.pausedMs));

export const isOver = (timer: FocusTimer, now: number) => elapsedMs(timer, now) >= timer.minutes * 60_000;

/** Whole minutes: a started one does not count yet. */
export const minutesDone = (timer: FocusTimer, now: number) => Math.floor(elapsedMs(timer, now) / 60_000);

export const pauseTimer = (timer: FocusTimer, now: number): FocusTimer => (timer.pausedAt ? timer : { ...timer, pausedAt: now });

export const resumeTimer = (timer: FocusTimer, now: number): FocusTimer =>
  (timer.pausedAt ? { ...timer, pausedAt: null, pausedMs: timer.pausedMs + Math.max(0, now - timer.pausedAt) } : timer);

/** "12:05", or "1:02:00" from an hour on. A second that has started still shows. */
export function clock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const [hours, minutes, seconds] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  const two = (value: number) => String(value).padStart(2, "0");
  return hours ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`;
}

/** What the browser kept, or null when there is nothing that can be used. */
export function readTimer(raw: string | null): FocusTimer | null {
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as Partial<FocusTimer>;
    const numbers = [t.before, t.minutes, t.startedAt, t.pausedMs].every((value) => Number.isFinite(value));
    if (typeof t.id !== "string" || typeof t.day !== "string" || !numbers || !(t.minutes! > 0)) return null;
    return { id: t.id, label: typeof t.label === "string" ? t.label : undefined, done: Number.isFinite(t.done) ? t.done : undefined, day: t.day, before: t.before!, minutes: t.minutes!, startedAt: t.startedAt!, pausedMs: t.pausedMs!, pausedAt: t.pausedAt ?? null };
  } catch {
    return null;
  }
}
