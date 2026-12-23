'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { isOver, minutesDone, pauseTimer, readTimer, resumeTimer, startTimer, type FocusTimer } from '@/use-cases/timer';

const KEY = 'identity-shift.timer';
const CHANGED = 'identity-shift.timer-changed';

/** Only where storage is blocked, so a timer still runs while the page is open. */
let memory: string | null = null;
let blocked = false;

/** An empty storage means that there is no timer: another tab may have saved or discarded it. */
const stored = () => {
  if (blocked) return memory;
  try {
    return localStorage.getItem(KEY);
  } catch {
    return memory;
  }
};

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** Why an experiment cannot be ended yet: afterwards the minutes of a timer have no day left to be saved on. */
export function timerInTheWay(): string | null {
  const timer = readTimer(stored());
  if (!timer) return null;
  const name = timer.label ?? 'a promise';
  if (timer.done === undefined) return `The timer for “${name}” is still on. Stop or discard it on Today first.`;
  return `${timer.done} ${timer.done === 1 ? 'minute' : 'minutes'} on “${name}” ${timer.done === 1 ? 'is' : 'are'} not saved yet. Save or discard them on Today first.`;
}

/** The start of the finished timer whose minutes are on their way. Kept here, so leaving Today does not forget it. */
let sending: number | null = null;
const setSending = (startedAt: number | null) => {
  sending = startedAt;
  window.dispatchEvent(new Event(CHANGED));
};

/**
 * The one timer of this browser. When it ends, by itself or by a tap, `save` gets the whole minutes it ran, and the
 * timer is only taken away once that says they are saved. Without a connection they stay, to be saved later.
 * `ring` is for an end by itself: the time is up, also if that happened while the app was closed, or it is left
 * over from an earlier day.
 */
export function useFocusTimer(today: string, ring: (timer: FocusTimer, minutes: number) => void, save: (timer: FocusTimer, minutes: number) => Promise<boolean>) {
  const raw = useSyncExternalStore(subscribe, stored, () => null);
  const timer = useMemo(() => readTimer(raw), [raw]);
  const [now, setNow] = useState(0);
  const saving = useSyncExternalStore(subscribe, () => sending, () => null);
  const calls = useRef({ ring, save });
  useEffect(() => { calls.current = { ring, save }; });

  const write = useCallback((next: FocusTimer | null) => {
    memory = next && JSON.stringify(next);
    try {
      if (memory) localStorage.setItem(KEY, memory);
      else localStorage.removeItem(KEY);
    } catch {
      blocked = true;
    }
    setNow(Date.now());
    window.dispatchEvent(new Event(CHANGED));
  }, []);

  /** The saved timer, if it is still this one: another tab may have been first. */
  const current = useCallback((known: FocusTimer) => {
    const found = readTimer(stored());
    return found?.startedAt === known.startedAt ? found : null;
  }, []);

  /** Ends the timer. Null when another tab was first, or not a whole minute ran. */
  const finish = useCallback((ending: FocusTimer) => {
    const found = current(ending);
    if (!found || found.done !== undefined) return null;
    const at = Date.now();
    const done = minutesDone(found, at);
    const ended = done > 0 ? { ...found, pausedAt: found.pausedAt ?? at, done } : null;
    write(ended);
    return ended;
  }, [current, write]);

  const send = useCallback(async (ended: FocusTimer) => {
    if (sending === ended.startedAt) return; // sending it twice would count it twice
    setSending(ended.startedAt);
    try {
      const saved = await calls.current.save(ended, ended.done!);
      if (saved && current(ended)) write(null);
    } finally {
      setSending(null);
    }
  }, [current, write]);

  useEffect(() => {
    if (!timer || timer.done !== undefined) return;
    const check = () => {
      const at = Date.now();
      setNow(at);
      const leftOver = timer.pausedAt !== null && timer.day !== today;
      if (!isOver(timer, at) && !leftOver) return;
      const ended = finish(timer);
      if (!ended) return;
      calls.current.ring(ended, ended.done!);
      void send(ended);
    };
    const first = setTimeout(check, 0);
    const every = timer.pausedAt === null ? setInterval(check, 250) : undefined;
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [timer, today, finish, send]);

  return {
    /** The timer that runs or stands still. */
    timer: timer && timer.done === undefined ? timer : null,
    /** One that has ended and whose minutes are not saved yet. */
    ended: timer?.done !== undefined ? timer : null,
    saving: saving !== null && saving === timer?.startedAt,
    now,
    start: (id: string, label: string, before: number, target: number) => write(startTimer(id, today, before, target, Date.now(), label)),
    pause: () => timer && write(pauseTimer(timer, Date.now())),
    resume: () => timer && write(resumeTimer(timer, Date.now())),
    stop: () => {
      const ended = timer && finish(timer);
      if (ended) void send(ended);
    },
    retry: () => {
      if (timer?.done !== undefined) void send(timer);
    },
    discard: () => write(null),
  };
}
