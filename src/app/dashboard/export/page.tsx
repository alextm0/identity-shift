import type { Metadata } from "next";
import { AiExportPanel } from "@/components/export/ai-export-panel";
import { getFullRecord } from "@/queries/export";
import { buildAiExport } from "@/use-cases/ai-export";

export const metadata: Metadata = { title: "Export for AI" };

const LATER_QUESTIONS = [
  "What usually happens the day before I miss?",
  "Which blocker costs me the most, and when does it show up?",
  "What do I write about on my best days?",
  "Where does my monthly rating differ from the record?",
];

export default async function ExportPage() {
  const record = await getFullRecord();
  const logged = record.dailyLogs.length;

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-4 md:py-12">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Ask an AI what it sees</h1>
        <p className="mt-4 leading-relaxed text-white/70">
          This puts your whole record into one text, with the instructions already at the top. Paste it into Claude,
          ChatGPT or any other AI and send it.
        </p>
        {logged < 14 && (
          <p className="mt-3 leading-relaxed text-white/70">
            You have {logged} logged {logged === 1 ? "day" : "days"}. Patterns start to mean something after about 14.
          </p>
        )}
      </div>

      <AiExportPanel text={buildAiExport(record)} fileName={`my-record-${record.today}.md`} />

      <div>
        <h2 className="text-lg font-bold">Good questions to ask next</h2>
        <ul className="mt-3 space-y-2 text-white/70">
          {LATER_QUESTIONS.map((q) => <li key={q}>{q}</li>)}
        </ul>
      </div>

      <p className="border-t border-white/10 pt-6 text-sm leading-relaxed text-white/60">
        Your name, email, signature, brain dump and letter are left out. Everything you typed in your daily lines,
        reviews and goals is included, so check it if you mention other people.
      </p>
    </div>
  );
}
