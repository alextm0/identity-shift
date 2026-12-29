import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CalendarRange, Flag, Moon, Sparkles } from "lucide-react";
import { hasSession, PublicHeader } from "@/components/landing/public-header";
import { FocusShell } from "@/components/layout/dashboard-shell";
import { Page } from "@/components/layout/page";
import { PrincipleArt } from "@/components/principles/principle-art";
import { Button } from "@/components/ui/button";
import { MANIFESTO_TITLE, PRINCIPLES, RHYTHM } from "@/lib/content/manifesto";

export const metadata: Metadata = {
  title: "Manifesto",
  description: "Do less. Record it. Learn from it. The six ideas behind Identity Shifter and how to use it.",
};

// Rendered per request so the page scripts carry the security nonce
export const dynamic = "force-dynamic";

/** In the order of RHYTHM. */
const ICONS = [Moon, CalendarCheck, CalendarRange, Flag, Sparkles];

export default async function ManifestoPage() {
  const signedIn = await hasSession();

  return (
    <FocusShell>
      <Page className="flex flex-col gap-12">
        <div className="flex flex-col gap-8">
          <PublicHeader back={signedIn ? { href: "/account/settings", label: "Settings" } : { href: "/", label: "Home" }} />

          <header>
            {/* The three sentences are the whole idea, so they are the largest thing here */}
            <h1 aria-label={`Manifesto: ${MANIFESTO_TITLE}`} className="text-[2.5rem] leading-[1.1] font-medium tracking-tight text-ink sm:text-[3.25rem]">
              {MANIFESTO_TITLE.split(". ").map((line, i) => (
                <span key={line} className={i === 1 ? "block text-link" : "block"}>{line.replace(/\.$/, "")}.</span>
              ))}
            </h1>
            <p className="diri-body mt-4 max-w-md text-pretty text-ink-secondary">
              Planning feels like progress. This is a place to see what you actually did.
            </p>
          </header>
        </div>

        <section aria-labelledby="ideas-title" className="flex flex-col gap-4">
          <h2 id="ideas-title" className="diri-title text-ink">Six ideas</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {PRINCIPLES.map((idea) => (
              <li key={idea.id} className="diri-surface-2 flex flex-col gap-5 rounded-2xl p-5">
                <PrincipleArt id={idea.id} />
                <div>
                  <h3 className="diri-title text-ink">{idea.title}</h3>
                  <p className="diri-body mt-1 text-pretty text-ink-secondary">{idea.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how-title" className="flex flex-col gap-4">
          <h2 id="how-title" className="diri-title text-ink">How it works</h2>
          <ol>
            {RHYTHM.map((step, i) => {
              const Icon = ICONS[i];
              return (
                <li key={step.when} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < RHYTHM.length - 1 && <span aria-hidden className="absolute top-11 bottom-0 left-5.5 w-px bg-border-strong" />}
                  <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/16 text-link">
                    <Icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 pt-2.5">
                    <h3 className="diri-subtitle text-ink">{step.when}</h3>
                    <p className="diri-body mt-0.5 text-pretty text-ink-secondary">{step.what}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <Button asChild size="lg" className="w-full sm:w-auto sm:self-start">
          <Link href={signedIn ? "/dashboard" : "/auth/sign-up"}>{signedIn ? "Open today" : "Start one experiment"}</Link>
        </Button>
      </Page>
    </FocusShell>
  );
}
