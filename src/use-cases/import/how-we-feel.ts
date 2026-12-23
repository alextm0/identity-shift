import { format, isValid, parse, subHours } from "date-fns";
import { isRealDay, type FeelingRow } from "@/lib/validators/import";
import { parseCsv } from "./csv";
import { ImportError } from "./import-error";

export const HOW_WE_FEEL = "how-we-feel";

/** "2026 Wed Dec 23 2:20 AM", and the same on a phone with a 24-hour clock. */
const DATE_FORMATS = ["yyyy EEE MMM d h:mm a", "yyyy EEE MMM d HH:mm", "yyyy-MM-dd HH:mm", "yyyy-MM-dd'T'HH:mm:ss"];

function readDate(text: string): Date | null {
  // iPhones may put a narrow no-break space before AM and PM
  const plain = text.replace(/\s+/g, " ").replace(/\bSept\b/, "Sep").trim();
  for (const shape of DATE_FORMATS) {
    const date = parse(plain, shape, new Date(2000, 0, 1));
    if (isValid(date)) return date;
  }
  return null;
}

const list = (cell: string | undefined) => [...new Set((cell ?? "").split(";").map((word) => word.trim()).filter(Boolean))];

/** A short mark of a text (FNV-1a). */
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(36);
}

/** Sleep and exercise, as the file has them. A 0 stays a 0: a day without exercise is a real answer. */
function measured(cell: string | undefined): number | null {
  const value = Number.parseFloat(cell ?? "");
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** For the rest, the app writes 0 when it does not know, so a 0 is no answer. */
function amount(cell: string | undefined): number | null {
  const value = Number.parseFloat(cell ?? "");
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** What the person wrote themselves in the guided questions. The questions and answers of the app are left out. */
function ownReflections(cell: string | undefined): string[] {
  try {
    const parts: unknown = JSON.parse(cell || "[]");
    if (!Array.isArray(parts)) return [];
    return parts.filter((part) => part?.role === "user" && typeof part.text === "string").map((part) => part.text.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Check-ins from a How We Feel export. Times are on the person's own clock, and a check-in before the hour
 * at which their day starts belongs to the day before.
 */
export function readHowWeFeel(text: string, dayStartsAt: number): { rows: FeelingRow[]; unreadable: number } {
  const [header, ...lines] = parseCsv(text);
  const column = (name: string) => header?.indexOf(name) ?? -1;
  if (column("Date") < 0 || column("Mood") < 0) {
    throw new ImportError("This is not a How We Feel export. Pick the CSV file that How We Feel makes.");
  }

  const cellOf = (line: string[], name: string) => (column(name) < 0 ? undefined : line[column(name)]);
  const rows: FeelingRow[] = [];
  const seen = new Map<string, number>();
  let unreadable = 0;
  for (const line of lines) {
    const date = readDate(cellOf(line, "Date") ?? "");
    const feelings = list(cellOf(line, "Mood"));
    if (!date || feelings.length === 0 || !isRealDay(format(date, "yyyy-MM-dd")) || !isRealDay(format(subHours(date, dayStartsAt), "yyyy-MM-dd"))) {
      unreadable += 1;
      continue;
    }
    const at = format(date, "yyyy-MM-dd'T'HH:mm");
    // The feelings are part of the id, so two check-ins of one minute cannot take each other's place in a later file
    const id = `${at}~${fingerprint([...feelings].sort().join(";"))}`;
    const nth = (seen.get(id) ?? 0) + 1;
    seen.set(id, nth);
    const note = [cellOf(line, "Notes")?.trim(), ...ownReflections(cellOf(line, "Reflections"))].filter(Boolean).join("\n\n");
    rows.push({
      externalId: nth === 1 ? id : `${id}#${nth}`,
      day: format(subHours(date, dayStartsAt), "yyyy-MM-dd"),
      at,
      feelings,
      people: list(cellOf(line, "Tags (People)")),
      places: list(cellOf(line, "Tags (Places)")),
      events: list(cellOf(line, "Tags (Events)")),
      note: note.slice(0, 5000) || null,
      sleepHours: measured(cellOf(line, "Sleep")),
      exerciseMin: measured(cellOf(line, "Exercise")),
      meditationMin: amount(cellOf(line, "Meditation")),
      steps: amount(cellOf(line, "Steps")),
    });
  }
  if (rows.length === 0) throw new ImportError("There are no check-ins in this file.");
  return { rows, unreadable };
}
