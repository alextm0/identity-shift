"use client";

import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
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
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <Button onClick={copy} className="h-14 rounded-xl bg-action-emerald text-base normal-case text-[#09090b] hover:bg-action-emerald/90">
          {copied ? <Check className="mr-2 h-5 w-5" /> : <Copy className="mr-2 h-5 w-5" />}
          {copied ? "Copied" : "Copy for AI"}
        </Button>
        <Button onClick={download} variant="outline" className="h-14 rounded-xl border-white/15 text-base normal-case text-white">
          <Download className="mr-2 h-5 w-5" /> Download file
        </Button>
      </div>
      <details className="rounded-xl border border-white/10 bg-white/[0.03]">
        <summary className="cursor-pointer p-4 font-semibold text-white">See exactly what is shared</summary>
        <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap break-words border-t border-white/10 p-4 text-xs leading-relaxed text-white/70">{text}</pre>
      </details>
    </div>
  );
}
