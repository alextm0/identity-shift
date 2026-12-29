"use client";

import { useMemo, useState } from "react";
import { addDays } from "date-fns";
import { Check, ChevronRight, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { SettingRow, Switch } from "@/components/ui/setting-row";
import { buildAiExport, type AiExportData } from "@/use-cases/ai-export";
import { localDay, localKey } from "@/use-cases/promise-days";

const PERIODS = [
  { value: 28, label: "4 weeks" },
  { value: 90, label: "3 months" },
  { value: 0, label: "Everything" },
] as const;

export function AiExportPanel({ record }: { record: AiExportData }) {
  const [days, setDays] = useState<number>(0);
  const [withJournal, setWithJournal] = useState(false);
  const text = useMemo(() => {
    const from = days > 0 ? localKey(addDays(localDay(record.today), 1 - days)) : undefined;
    return buildAiExport(record, { from, withJournal });
  }, [record, days, withJournal]);
  const fileName = `my-record-${record.today}.md`;
  const hasJournal = record.habitDays.some((row) => row.note)
    || record.feelings.some((row) => row.note || row.people?.length || row.places?.length || row.events?.length);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Copied. Paste it into your AI chat.");
      setTimeout(() => setCopied(false), 3000);
    } catch {
      toast.error("Your browser blocked copying. Use Download instead.");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-4">
      <Segmented label="Period" value={days} options={PERIODS} onChange={setDays} />
      {hasJournal && (
        <div className="diri-surface-2 rounded-2xl">
          <SettingRow id="with-journal" label="Include my notes" hint="What you wrote in How We Feel and Grit, with who and where you were.">
            <Switch labelledBy="with-journal" checked={withJournal} onChange={setWithJournal} />
          </SettingRow>
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button onClick={copy} size="lg">
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy for AI"}
        </Button>
        <Button onClick={download} size="lg" variant="outline">
          <Download className="size-4" /> Download file
        </Button>
      </div>
      <details className="group diri-surface-2 rounded-2xl">
        <summary className="diri-body flex min-h-11 list-none items-center justify-between rounded-2xl px-4 text-ink [&::-webkit-details-marker]:hidden">
          See exactly what is shared
          <ChevronRight
            className="shrink-0 size-4 text-ink-muted transition-transform duration-140 group-open:rotate-90"
            strokeWidth={1.75}
            aria-hidden
          />
        </summary>
        <pre
          tabIndex={0}
          className="diri-caption max-h-[50vh] overflow-auto border-t border-border p-4 font-mono break-words whitespace-pre-wrap text-ink-secondary"
        >
          {text}
        </pre>
      </details>
    </div>
  );
}
