"use client";

import { addDays, format, isSameDay, startOfWeek } from "date-fns";
import { usePersonNow } from "@/components/layout/person-now";
import type { DailyLog } from "@/lib/types";
import { KeptBarChart, type KeptBar } from "./kept-bar-chart";

interface WeeklyProgressChartProps {
  weeklyLogs: DailyLog[];
  /** How many promises were kept on a day, YYYY-MM-DD. */
  keptOn: (day: string) => number;
  /** Promises to keep in the whole week */
  weekTarget: number;
}

/** Promises kept on each day, Monday to Sunday. */
export function WeeklyProgressChart({ weeklyLogs, keptOn, weekTarget }: WeeklyProgressChartProps) {
  const today = usePersonNow();
  const monday = startOfWeek(today, { weekStartsOn: 1 });
  const perDay = Math.round((weekTarget / 7) * 10) / 10;

  const bars: KeptBar[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const logged = weeklyLogs.some((log) => isSameDay(new Date(log.date), date));
    const kept = keptOn(format(date, "yyyy-MM-dd"));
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
