"use client";

import { useState } from "react";
import { Check, ChevronRight, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function AiExportPanel({ text, fileName }: { text: string; fileName: string }) {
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
    <div className="space-y-4">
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
            className="size-4 text-ink-muted transition-transform duration-140 group-open:rotate-90"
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
