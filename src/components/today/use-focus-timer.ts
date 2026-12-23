'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { isOver, minutesDone, pauseTimer, readTimer, resumeTimer, startTimer, type FocusTimer } from '@/use-cases/timer';

const KEY = 'identity-shift.timer';
const CHANGED = 'identity-shift.timer-changed';

const stored = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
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

/** Kept even where storage is blocked, so a timer still runs while the page is open. */
let memory: string | null = null;

/**
 * The one running timer of this browser. `onDue` is called once with the whole minutes that ran, when its time is up,
 * also if that happened while the app was closed, or when it is left over from an earlier day.
 */
export function useFocusTimer(today: string, onDue: (timer: FocusTimer, minutes: number) => void) {
  const raw = useSyncExternalStore(subscribe, () => stored() ?? memory, () => null);
  const timer = useMemo(() => readTimer(raw), [raw]);
  const [now, setNow] = useState(0);
  const due = useRef(onDue);
  useEffect(() => { due.current = onDue; });

  const write = useCallback((next: FocusTimer | null) => {
    memory = next && JSON.stringify(next);
    try {
      if (memory) localStorage.setItem(KEY, memory);
      else localStorage.removeItem(KEY);
    } catch {
      // Storage is blocked
    }
    setNow(Date.now());
    window.dispatchEvent(new Event(CHANGED));
  }, []);

  /** Takes the timer away, and says whether it was still there: another tab may have been first. */
  const take = useCallback((taken: FocusTimer) => {
    if (readTimer(stored() ?? memory)?.startedAt !== taken.startedAt) return false;
    write(null);
    return true;
  }, [write]);

  useEffect(() => {
    if (!timer) return;
    const check = () => {
      const at = Date.now();
      setNow(at);
      const leftOver = timer.pausedAt !== null && timer.day !== today;
      if ((isOver(timer, at) || leftOver) && take(timer)) due.current(timer, minutesDone(timer, at));
    };
    const first = setTimeout(check, 0);
    const every = timer.pausedAt === null ? setInterval(check, 250) : undefined;
    return () => {
      clearTimeout(first);
      clearInterval(every);
    };
  }, [timer, today, take]);

  return {
    timer,
    now,
    start: (id: string, before: number, target: number) => write(startTimer(id, today, before, target, Date.now())),
    pause: () => timer && write(pauseTimer(timer, Date.now())),
    resume: () => timer && write(resumeTimer(timer, Date.now())),
    /** Takes the timer away and gives the whole minutes it ran, 0 when another tab took it first. */
    stop: () => (timer && take(timer) ? minutesDone(timer, Date.now()) : 0),
  };
}
