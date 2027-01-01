import type { ReactNode } from 'react';
import Link from 'next/link';
import { Page } from '@/components/layout/page';
import { Button } from '@/components/ui/button';
import { RHYTHM } from '@/lib/content/manifesto';
import { ExampleDays } from './example-days';
import { ExampleToday } from './example-today';
import { hasSession, PublicHeader } from './public-header';
import { TermList } from './term-list';

/** Every part of the page shares these two columns: words, then what they describe. */
const columns = 'grid gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]';

function Part({ title, text, children }: { title: string; text: string; children: ReactNode }) {
    return (
        <section className={columns}>
            <div>
                <h2 className="diri-title text-ink">{title}</h2>
                <p className="diri-body mt-1 max-w-sm text-ink-secondary">{text}</p>
            </div>
            <div>{children}</div>
        </section>
    );
}

export async function LandingPage() {
    const signedIn = await hasSession();
    const [today, ...later] = RHYTHM;

    const start = (
        <Button asChild size="lg" className="max-sm:w-full">
            <Link href={signedIn ? '/dashboard' : '/auth/sign-up'}>Start one experiment</Link>
        </Button>
    );

    return (
        <div className="px-4 pt-3 pb-16 sm:px-6 md:px-10 md:pt-5 md:pb-24">
            <Page width="wide">
                <PublicHeader>
                    <Button asChild variant="ghost" className="max-sm:hidden">
                        <Link href="/docs">Manifesto</Link>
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

                <main className="space-y-16 md:space-y-24">
                    <div className={`${columns} gap-y-10 md:pt-6`}>
                        <div className="lg:pt-7">
                            <h1 className="diri-display text-pretty text-ink">See what you actually did.</h1>
                            <p className="diri-body mt-2 max-w-sm text-ink-secondary">
                                Pick one small thing, do it for a few weeks, and mark each day kept or not kept. It takes
                                two minutes a day.
                            </p>
                            <div className="mt-6 flex flex-wrap items-center gap-2">
                                {start}
                                <Button asChild variant="ghost" size="lg" className="max-sm:w-full">
                                    <Link href="/docs">Read the principles</Link>
                                </Button>
                            </div>
                        </div>
                        <ExampleToday />
                    </div>

                    <Part title="What a day looks like" text={`${today.what} A miss gets logged the same way.`}>
                        <ExampleDays />
                    </Part>

                    <Part title="What the weeks look like" text="An experiment runs for two to eight weeks. You decide what happens next.">
                        <TermList items={later.map((r) => ({ term: r.when, text: r.what }))} />
                    </Part>

                    <Part
                        title="Your record stays yours"
                        text="Other people using the app cannot see it. You can export all of it at any time."
                    >
                        {start}
                        <Link href="/privacy" className="diri-focus diri-body ml-4 inline-flex min-h-11 items-center rounded-lg text-link underline-offset-4 hover:underline max-sm:ml-0">
                            What is kept and how to delete it
                        </Link>
                    </Part>
                </main>
            </Page>
        </div>
    );
}
