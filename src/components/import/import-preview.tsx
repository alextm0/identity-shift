import type { FeelingRow, HabitRow } from "@/lib/validators/import";
import { feelingGroup } from "@/use-cases/import/feelings";

/** The most common words, most common first. */
function mostCommon(words: string[], limit: number) {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface PreviewLine {
  label: string;
  text: string;
}

export function feelingPreview(rows: FeelingRow[]): PreviewLine[] {
  const count = (has: (row: FeelingRow) => unknown) => rows.filter((row) => has(row)).length;
  const words = rows.flatMap((row) => row.feelings);
  const unsorted = [...new Set(words.filter((word) => !feelingGroup(word)))];
  const lines = [
    { label: "Check-ins", text: `${rows.length} on ${plural(new Set(rows.map((r) => r.day)).size, "day", "days")}` },
    { label: "Most common", text: mostCommon(words, 4).map(([word, n]) => `${word} ${n}`).join(", ") },
    { label: "Your words", text: plural(count((r) => r.note), "check-in", "check-ins") },
    { label: "Sleep", text: plural(count((r) => r.sleepHours), "check-in", "check-ins") },
    { label: "Exercise", text: plural(count((r) => r.exerciseMin), "check-in", "check-ins") },
    { label: "Meditation", text: plural(count((r) => r.meditationMin), "check-in", "check-ins") },
    { label: "Not sorted yet", text: unsorted.join(", ") },
  ];
  return lines.filter((line) => line.text && !line.text.startsWith("0 "));
}

export function habitPreview(rows: HabitRow[]): PreviewLine[] {
  const count = (state: HabitRow["state"]) => rows.filter((row) => row.state === state).length;
  const states = [
    [count("kept"), "kept"], [count("partly"), "partly"], [count("missed"), "missed"],
    [count("skipped"), "skipped"], [count("tracked"), "tracked"],
  ] as const;
  return [
    { label: "Marked days", text: String(rows.length) },
    { label: "Answers", text: states.filter(([n]) => n > 0).map(([n, name]) => `${n} ${name}`).join(", ") },
    { label: "Habits", text: mostCommon(rows.map((row) => row.habit), 50).map(([name, n]) => `${name} ${n}`).join(", ") },
  ].filter((line) => line.text);
}
