"use client";

import { addDays, format, isSameDay, startOfWeek } from "date-fns";
import { usePersonNow } from "@/components/layout/person-now";
import type { DailyLog, PromiseLog } from "@/lib/types";
import { KeptBarChart, type KeptBar } from "./kept-bar-chart";

interface WeeklyProgressChartProps {
  weeklyLogs: DailyLog[];
  promiseLogs: PromiseLog[];
  /** Promises to keep in the whole week */
  weekTarget: number;
}

/** Promises kept on each day, Monday to Sunday. */
export function WeeklyProgressChart({ weeklyLogs, promiseLogs, weekTarget }: WeeklyProgressChartProps) {
  const today = usePersonNow();
  const monday = startOfWeek(today, { weekStartsOn: 1 });
  const perDay = Math.round((weekTarget / 7) * 10) / 10;

  const bars: KeptBar[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const logged = weeklyLogs.some((log) => isSameDay(new Date(log.date), date));
    const kept = promiseLogs.filter((p) => p.completed && isSameDay(new Date(p.date), date)).length;
    const future = date > today;

    return {
      tick: format(date, "EEE"),
      subtick: format(date, "d"),
      value: logged ? kept : 0,
      cap: logged ? String(kept) : future ? "" : "–",
      title: format(date, "EEEE, MMMM d"),
      detail: logged ? `${kept} kept` : future ? "Still to come" : "Not logged",
    };
  });

  return (
    <KeptBarChart
      bars={bars}
      target={weekTarget / 7}
      targetLabel={`${perDay} kept a day makes all ${weekTarget}`}
    />
  );
}
