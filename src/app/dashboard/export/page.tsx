import type { Metadata } from "next";
import { AiExportPanel } from "@/components/export/ai-export-panel";
import { Page, PageHeader } from "@/components/layout/page";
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
    <Page>
      <div className="space-y-2">
        <PageHeader
          title="Export for AI"
          description="Your whole record as one text, with instructions for the AI at the top. Paste it into Claude, ChatGPT or any other AI."
        />
        {logged < 14 && (
          <p className="diri-body text-ink-secondary">
            You have {logged} logged {logged === 1 ? "day" : "days"}. Patterns start to mean something after about 14.
          </p>
        )}
      </div>

      <AiExportPanel text={buildAiExport(record)} fileName={`my-record-${record.today}.md`} />

      <section>
        <h2 className="diri-title text-ink">Good questions to ask next</h2>
        <ul className="diri-body mt-2 space-y-1.5 text-ink-secondary">
          {LATER_QUESTIONS.map((q) => <li key={q}>{q}</li>)}
        </ul>
      </section>

      <p className="diri-caption border-t border-border pt-6 text-ink-secondary">
        Your name, email, signature, brain dump and letter are left out. Everything you typed in your daily lines,
        reviews and goals is included, so check it if you mention other people.
      </p>
    </Page>
  );
}
