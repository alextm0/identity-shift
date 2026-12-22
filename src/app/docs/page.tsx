import type { Metadata } from "next";
import Link from "next/link";
import { hasSession, PublicHeader } from "@/components/landing/public-header";
import { TermList } from "@/components/landing/term-list";
import { FocusShell } from "@/components/layout/dashboard-shell";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { MANIFESTO_TITLE, PRINCIPLES, RHYTHM } from "@/lib/content/manifesto";

export const metadata: Metadata = {
  title: "Manifesto",
  description: "Do less. Record it. Learn from it. The six ideas behind Identity Shifter and how to use it.",
};

// Rendered per request so the page scripts carry the security nonce
export const dynamic = "force-dynamic";

export default async function ManifestoPage() {
  const signedIn = await hasSession();

  return (
    <FocusShell>
      <Page className="space-y-10">
        <PublicHeader back={signedIn ? { href: "/dashboard", label: "Today" } : { href: "/", label: "Home" }} />

        <PageHeader title="Manifesto" />

        <div className="space-y-1">
          <p className="diri-title text-ink">{MANIFESTO_TITLE}</p>
          <p className="diri-body text-ink-secondary">
            Planning feels like progress. It isn&apos;t. This is a place to see what you actually did.
          </p>
        </div>

        <section aria-labelledby="ideas-title" className="space-y-4">
          <h2 id="ideas-title" className="diri-title text-ink">The ideas</h2>
          <TermList items={PRINCIPLES.map((p) => ({ term: p.title, text: p.text }))} />
        </section>

        <section aria-labelledby="how-title" className="space-y-4">
          <h2 id="how-title" className="diri-title text-ink">How it works</h2>
          <TermList items={RHYTHM.map((r) => ({ term: r.when, text: r.what }))} />
        </section>

        <Button asChild size="lg" className="max-sm:w-full">
          <Link href={signedIn ? "/dashboard" : "/auth/sign-up"}>Start one experiment</Link>
        </Button>
      </Page>
    </FocusShell>
  );
}
