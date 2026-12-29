import type { Metadata } from "next";
import Link from "next/link";
import { Learned } from "@/components/experiment/learned";
import { Page, PageHeader } from "@/components/layout/page";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/date-utils";
import { getLearned } from "@/queries/experiment";
import { calibration } from "@/use-cases/bet";

export const metadata: Metadata = { title: "What I know about me", robots: { index: false, follow: false } };

export default async function LearnedPage() {
  const experiments = await getLearned();
  const bets = calibration(experiments.flatMap((e) => e.bet ?? []));

  return (
    <Page>
      <div>
        <BackLink href="/dashboard/sprint" label="Experiment" className="mb-4" />
        <PageHeader title="What I know about me" />
      </div>

      {bets && (
        <p className="diri-body diri-surface-2 rounded-2xl p-5 tabular-nums text-ink">
          Your bets are off by {bets.off} {bets.off === 1 ? "day" : "days"} on average
          {bets.lean > 0 ? ", mostly too hopeful." : bets.lean < 0 ? ". You do better than you think." : "."}
        </p>
      )}

      {experiments.length === 0 ? (
        <section className="diri-surface-2 rounded-2xl p-5">
          <p className="diri-body text-pretty text-ink">Nothing yet. When you end an experiment, what it taught you comes here.</p>
          <Button asChild size="lg" variant="outline" className="mt-4">
            <Link href="/dashboard/sprint">See your experiment</Link>
          </Button>
        </section>
      ) : (
        <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
          {experiments.map((e) => (
            <li key={e.id} className="flex flex-col gap-1 px-5 py-4">
              <Learned sprintId={e.id} initial={e.note} />
              <p className="diri-caption tabular-nums text-ink-secondary">
                <Link href={`/dashboard/sprint/${e.id}`} className="wrap-anywhere underline underline-offset-4 decoration-border hover:decoration-current">{e.name}</Link>
                . Ended {formatDay(e.ended, "MMMM d, yyyy")}.{e.bet && ` You bet ${e.bet.bet} days and kept it on ${e.bet.kept}.`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
