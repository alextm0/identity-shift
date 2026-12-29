import type { Metadata } from "next";
import { AiExportPanel } from "@/components/export/ai-export-panel";
import { Page, PageHeader } from "@/components/layout/page";
import { BackLink } from "@/components/ui/back-link";
import { getFullRecord } from "@/queries/export";

export const metadata: Metadata = { title: "Export for AI" };

const LATER_QUESTIONS = [
  "What usually happens the day before I miss?",
  "Which blocker costs me the most, and when does it show up?",
  "What do I write about on my best days?",
  "What do I do and how do I sleep on the days before I feel good?",
  "Where does my monthly rating differ from the record?",
];

export default async function ExportPage() {
  const record = await getFullRecord();
  const logged = record.dailyLogs.length;
  // Never part of this file, so they do not have to travel either
  const plans = record.plans.map((plan) => ({ ...plan, signatureImage: null, brainDump: null, futureYouLetter: null }));

  return (
    <Page>
      <div className="flex flex-col gap-2">
        <BackLink href="/account/settings" label="Settings" className="self-start" />
        <PageHeader
          title="Export for AI"
          description="Your record as one text, with instructions for the AI at the top. Paste it into Claude, ChatGPT or any other AI."
        />
        {logged < 14 && (
          <p className="diri-body text-ink-secondary">
            You have {logged} logged {logged === 1 ? "day" : "days"}. Patterns start to mean something after about 14.
          </p>
        )}
      </div>

      <AiExportPanel record={{ ...record, plans }} />

      <section>
        <h2 className="diri-title text-ink">Good questions to ask next</h2>
        <ul className="diri-body mt-2 flex flex-col gap-1.5 text-ink-secondary">
          {LATER_QUESTIONS.map((q) => <li key={q}>{q}</li>)}
        </ul>
      </section>

      <p className="diri-caption border-t border-border pt-6 text-ink-secondary">
        Your name, email, signature, brain dump and letter are left out. Everything you typed in your daily lines,
        comments, reviews and goals is included, so check it if you mention other people.
      </p>
    </Page>
  );
}
