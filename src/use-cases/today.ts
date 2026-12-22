import { endOfWeek, format, startOfWeek, subDays } from "date-fns";
import { dayKey } from "@/lib/date-utils";
import { commitmentInWindow, type CommitmentPromise, type SprintWindow } from "./commitments";

interface PromiseMark {
  promiseId: string;
  date: Date | string;
  completed: boolean;
}

/** How often a promise was kept from Monday to Sunday, counted the same way as on the week page. */
export function weekProgress(
  promise: CommitmentPromise & { id: string },
  marks: PromiseMark[],
  sprint: SprintWindow,
  now: Date
) {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const sunday = endOfWeek(now, { weekStartsOn: 1 });
  const [first, last] = [format(monday, "yyyy-MM-dd"), format(sunday, "yyyy-MM-dd")];
  const kept = marks.filter((m) =>
    m.promiseId === promise.id && m.completed && dayKey(m.date) >= first && dayKey(m.date) <= last
  ).length;
  const target = commitmentInWindow(promise, monday, sunday, sprint);

  return { kept, target, progress: target > 0 ? Math.min(100, (kept / target) * 100) : 0 };
}

export interface StripDay {
  date: Date;
  isToday: boolean;
  hasLog: boolean;
  /** Promises kept that day. */
  kept: number;
}

/** The last days, oldest first, with what was kept on each. */
export function stripDays(count: number, logs: { date: Date | string }[], marks: PromiseMark[], now: Date): StripDay[] {
  const logged = new Set(logs.map((l) => dayKey(l.date)));
  return Array.from({ length: count }, (_, i) => {
    const date = subDays(now, count - 1 - i);
    const key = format(date, "yyyy-MM-dd");
    return {
      date,
      isToday: i === count - 1,
      hasLog: logged.has(key),
      kept: marks.filter((m) => m.completed && dayKey(m.date) === key).length,
    };
  });
}
