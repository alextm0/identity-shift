"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileUp } from "lucide-react";
import { toast } from "sonner";
import { importFeelingsAction, importHabitsAction, removeImportAction } from "@/actions/imports";
import { DotLoader } from "@/components/motion/dot-loader";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Switch } from "@/components/ui/setting-row";
import type { ImportSummary } from "@/data-access/imports";
import { formatDay } from "@/lib/date-utils";
import { type FeelingRow, type HabitRow, type ImportSource } from "@/lib/validators/import";
import { readGrit } from "@/use-cases/import/grit";
import { readHowWeFeel } from "@/use-cases/import/how-we-feel";
import { ImportError } from "@/use-cases/import/import-error";
import { inParts } from "@/use-cases/import/parts";
import { feelingPreview, habitPreview, type PreviewLine } from "./import-preview";

const ABOUT: Record<ImportSource, { name: string; accept: string; steps: string; things: string; leftOut: string }> = {
  "how-we-feel": {
    name: "How We Feel",
    accept: ".csv,text/csv",
    steps: "Export your data in How We Feel, then pick the CSV file here.",
    things: "check-ins",
    leftOut: "Weather, water, caffeine, alcohol and cycle stay out.",
  },
  grit: {
    name: "Grit",
    accept: ".json,application/json",
    steps: "Export your data in Grit as JSON, then pick the file here.",
    things: "marked days",
    leftOut: "Days you never marked stay out. Grit calls them missed, but nobody said so.",
  },
};

type Read =
  | { source: "how-we-feel"; rows: FeelingRow[]; lines: PreviewLine[]; problem: string | null }
  | { source: "grit"; rows: HabitRow[]; lines: PreviewLine[]; problem: string | null };

function read(source: ImportSource, text: string, dayStartsAt: number): Read {
  if (source === "grit") {
    const { rows } = readGrit(text);
    return { source, rows, lines: habitPreview(rows), problem: null };
  }
  const { rows, unreadable } = readHowWeFeel(text, dayStartsAt);
  const problem = unreadable > 0 ? `${unreadable} ${unreadable === 1 ? "row" : "rows"} could not be read.` : null;
  return { source, rows, lines: feelingPreview(rows), problem };
}

const span = (from: string, to: string) => (from === to ? formatDay(from) : `${formatDay(from)} to ${formatDay(to)}`);

interface ImportCardProps {
  source: ImportSource;
  dayStartsAt: number;
  saved: ImportSummary | null;
}

/** One app to bring a record in from: pick a file, look at it, save it, or take it all out again. */
export function ImportCard({ source, dayStartsAt, saved }: ImportCardProps) {
  const about = ABOUT[source];
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<Read | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [withWords, setWithWords] = useState(true);
  const [done, setDone] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  // The page that comes back after saving is not always shown, so this card keeps count itself
  const [summary, setSummary] = useState(saved);

  async function pick(chosen: File | undefined) {
    if (!chosen) return;
    setFile(null);
    setError(null);
    setDone(null);
    try {
      setFile(read(source, await chosen.text(), dayStartsAt));
    } catch (problem) {
      setError(problem instanceof ImportError ? problem.message : "This file could not be read.");
    }
  }

  async function save() {
    if (!file) return;
    setSaving(true);
    let count = 0;
    try {
      const send = async <Row extends { note: string | null }>(rows: Row[], action: (input: { rows: Row[] }) => Promise<{ success: boolean; error?: string }>) => {
        for (const part of inParts(withWords ? rows : rows.map((row) => ({ ...row, note: null })))) {
          const result = await action({ rows: part });
          if (!result.success) throw new Error(result.error);
          count += part.length;
          setDone(count);
        }
      };
      if (file.source === "grit") await send(file.rows, importHabitsAction);
      else await send(file.rows, importFeelingsAction);
      const days = file.rows.map((row) => row.day).concat(summary ? [summary.from, summary.to] : []).sort();
      setSummary({ count: Math.max(count, summary?.count ?? 0), from: days[0], to: days[days.length - 1] });
      setFile(null);
      toast.success(`Saved ${count} ${about.things}`);
      router.refresh();
    } catch (problem) {
      const why = problem instanceof Error && problem.message ? problem.message : "Could not save the file.";
      toast.error(count > 0 ? `${count} of ${file.rows.length} are saved. Press save again for the rest.` : why);
    } finally {
      setSaving(false);
      setDone(null);
    }
  }

  async function remove() {
    const result = await removeImportAction({ source });
    if (!result.success) {
      toast.error(result.error ?? "Could not remove it.");
      return;
    }
    setSummary(null);
    toast.success(`Everything from ${about.name} is removed`);
    router.refresh();
  }

  const days = file?.rows.map((row) => row.day).sort();
  return (
    <section aria-labelledby={`${id}-title`} className="diri-surface-2 space-y-4 rounded-2xl p-5">
      <div className="space-y-1">
        <h2 id={`${id}-title`} className="diri-title text-ink">{about.name}</h2>
        <p className="diri-body text-ink-secondary">
          {summary
            ? `${summary.count} ${about.things} from ${span(summary.from, summary.to)}. A newer file adds what is missing.`
            : about.steps}
        </p>
      </div>

      <input
        ref={input}
        id={`${id}-file`}
        type="file"
        accept={about.accept}
        className="sr-only"
        tabIndex={-1}
        aria-label={`${about.name} file`}
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {error && <p role="alert" className="diri-body text-status-danger-ink">{error}</p>}

      {file && days && (
        <div className="space-y-4">
          <dl className="divide-y divide-border border-y border-border">
            {[{ label: "Period", text: span(days[0], days[days.length - 1]) }, ...file.lines].map(({ label, text }) => (
              <div key={label} className="diri-body grid grid-cols-[7.5rem_1fr] gap-4 py-2.5">
                <dt className="text-ink-secondary">{label}</dt>
                <dd className="min-w-0 wrap-anywhere tabular-nums text-ink">{text}</dd>
              </div>
            ))}
          </dl>
          <div className="flex items-center justify-between gap-6">
            <div>
              <p id={`${id}-words`} className="diri-body text-ink">Save what you wrote</p>
              <p id={`${id}-words-hint`} className="diri-caption text-ink-secondary">
                Your notes show in Days, only for you. They go in the file for AI only if you tick them there.
              </p>
            </div>
            <Switch labelledBy={`${id}-words`} checked={withWords} disabled={saving} onChange={setWithWords} />
          </div>
          <p className="diri-caption text-ink-secondary">
            {about.leftOut} {file.problem}
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {file ? (
          <>
            <Button onClick={save} disabled={saving} aria-busy={saving}>
              {saving && <DotLoader label="Saving" />}
              {saving ? `${done ?? 0} of ${file.rows.length}` : `Save ${file.rows.length} ${about.things}`}
            </Button>
            <Button variant="ghost" onClick={() => setFile(null)} disabled={saving}>Cancel</Button>
          </>
        ) : (
          <>
            <Button variant={summary ? "outline" : "default"} onClick={() => input.current?.click()}>
              <FileUp className="size-4" aria-hidden /> {summary ? "Pick a newer file" : "Pick a file"}
            </Button>
            {summary && (
              <>
                <Button asChild variant="ghost"><Link href="/dashboard/days">See your days</Link></Button>
                <Button variant="ghost" onClick={() => setAsking(true)}>Remove</Button>
              </>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Remove everything from ${about.name}?`}
        description={`This removes ${summary?.count ?? 0} ${about.things} from Identity Shifter. ${about.name} itself keeps them, and what you wrote here stays.`}
        confirmText="Remove"
        variant="destructive"
        onConfirm={remove}
      />
    </section>
  );
}
