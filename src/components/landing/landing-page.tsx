import type { ReactNode } from 'react';
import Link from 'next/link';
import { Page } from '@/components/layout/page';
import { LookProvider } from '@/components/look/look-provider';
import { Button } from '@/components/ui/button';
import { RHYTHM } from '@/lib/content/manifesto';
import { FilmShowcase } from './film-showcase';
import { IdentityLoop } from './identity-loop';
import { InteractiveRhythm } from './interactive-rhythm';
import { InteractiveToday } from './interactive-today';
import { ManifestoSection } from './manifesto-section';
import { hasSession, PublicHeader } from './public-header';
import { Reveal } from './reveal';
import { TermList } from './term-list';

/** Every part of the page shares these two columns: words, then what they describe. */
const columns = 'grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start';

function Part({
  id,
  title,
  text,
  children,
}: {
  id?: string;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`${columns} scroll-mt-20`}>
      <div className="lg:pt-2">
        <h2 className="diri-title text-ink">{title}</h2>
        <p className="diri-body mt-1.5 max-w-sm text-ink-secondary">{text}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

export async function LandingPage() {
  const signedIn = await hasSession();
  const [, ...later] = RHYTHM;

  const start = (
    <Button asChild size="lg" className="max-sm:w-full">
      <Link href={signedIn ? '/dashboard' : '/auth/sign-up'}>Start one experiment</Link>
    </Button>
  );

  return (
    <LookProvider initial="widgets">
    <div className="diri-glow px-4 pt-3 pb-20 sm:px-6 md:px-10 md:pt-5 md:pb-28">
      <Page width="wide">
        <PublicHeader>
          <Button asChild variant="ghost" className="max-sm:hidden">
            <Link href="#how-it-works">How it works</Link>
          </Button>
          <Button asChild variant="ghost" className="max-sm:hidden">
            <Link href="#manifesto">Manifesto</Link>
          </Button>
          {signedIn ? (
            <>
              <Button asChild variant="ghost" className="max-sm:hidden">
                <Link href="/account/settings">Settings</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/dashboard">Today</Link>
              </Button>
            </>
          ) : (
            <Button asChild variant="secondary">
              <Link href="/auth/sign-in">Sign in</Link>
            </Button>
          )}
        </PublicHeader>

        <main className="space-y-14 md:space-y-28">
          {/* 1. Hero: restrained headline + live, interactive Today board */}
          <section className={`${columns} gap-y-10 md:pt-6`}>
            <div className="lg:pt-10">
              <h1 className="text-[36px] leading-[1.08] font-semibold tracking-[-0.03em] text-pretty text-ink sm:text-[44px]">
                See what you actually did.
              </h1>
              <p className="diri-body mt-4 max-w-sm text-ink-secondary">
                Change happens through tiny experiments and honest data, not vague resolutions. Pick up to three small
                promises and mark each day kept or not kept in two minutes.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-2.5">
                {start}
                <Button asChild variant="ghost" size="lg" className="max-sm:w-full">
                  <Link href="#manifesto">Read the manifesto</Link>
                </Button>
              </div>
              <p className="diri-caption mt-6 max-w-sm text-ink-muted">
                Try it: tap a promise.
              </p>
            </div>
            <InteractiveToday />
          </section>

          {/* 2. Studio 60fps product film with chapter jumps */}
          <Reveal>
            <section className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="diri-title text-ink">In motion</h2>
                <p className="diri-caption text-ink-secondary max-md:hidden">
                  Built for one hand on a phone, with keyboard shortcuts on desktop.
                </p>
              </div>
              <FilmShowcase src="/videos/demo-wide.mp4" tall="/videos/demo-tall.mp4" poster="/videos/demo-poster.png" />
            </section>
          </Reveal>

          {/* 3. What it's for: interactive 4-step walkthrough with studio stills */}
          <Reveal>
            <section id="how-it-works" className="scroll-mt-20 space-y-6">
              <div className="max-w-lg">
                <h2 className="diri-title text-ink">What this is for</h2>
                <p className="diri-body mt-1.5 text-ink-secondary">
                  Gather data about your life before trying to overhaul it. Start one small experiment, record what
                  happened, then reassess.
                </p>
              </div>
              <IdentityLoop />
            </section>
          </Reveal>

          {/* 4. Interactive daily proof, Sunday week, Classic/Spark Wheel, and Verdict */}
          <Reveal>
            <Part
              title="From annual plan to today"
              text="Review your year with an 8-area Classic or 10-area Spark wheel, pick a focus, and turn it into daily promises. A miss gets logged the same way as a win."
            >
              <InteractiveRhythm />
            </Part>
          </Reveal>

          {/* 5. Full Manifesto & 6 Principles */}
          <ManifestoSection />

          {/* 6. Experiment cadence — configurable from 2 weeks to 100-day challenges */}
          <Reveal className="max-md:hidden">
            <Part
              title="Short experiments, or a 100-day quest"
              text="Run a 2–8 week experiment, a 12-week quarterly quest, or a 100-day challenge. When it ends, decide: persist, pause, or pivot."
            >
              <TermList items={later.map((r) => ({ term: r.when, text: r.what }))} />
            </Part>
          </Reveal>

          {/* 7. Ownership & Privacy */}
          <Reveal>
            <Part
              title="Your record stays yours"
              text="Private by default. Export everything as JSON or Markdown anytime—including a clean format ready for AI reflection."
            >
              <div className="flex flex-wrap items-center gap-3">
                {start}
                <Link
                  href="/privacy"
                  className="diri-focus diri-body inline-flex min-h-11 items-center rounded-lg px-2 text-link underline-offset-4 hover:underline"
                >
                  What is kept and how to delete it
                </Link>
              </div>
            </Part>
          </Reveal>
        </main>
      </Page>
    </div>
    </LookProvider>
  );
}
