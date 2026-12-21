import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MANIFESTO_TITLE, PRINCIPLES, RHYTHM } from "@/lib/content/manifesto";

export const metadata: Metadata = {
  title: "Manifesto",
  description: "Do less. Record it. Learn from it. The six ideas behind Identity Shifter and how to use it.",
};

// Rendered per request so the page scripts carry the security nonce
export const dynamic = "force-dynamic";

export default function ManifestoPage() {
  return (
    <div className="min-h-screen bg-[#14141F] text-white">
      <div className="mx-auto max-w-2xl px-6 py-10 md:py-20">
        <Link href="/" className="inline-flex min-h-11 items-center text-sm text-white/60 hover:text-white">
          <ArrowLeft className="mr-2 h-4 w-4" /> Home
        </Link>

        <h1 className="mt-8 text-4xl md:text-6xl font-bold tracking-tight leading-[1.05]">{MANIFESTO_TITLE}</h1>
        <p className="mt-6 text-lg leading-relaxed text-white/70">
          Planning feels like progress. It isn&apos;t. This is a place to see what you actually did.
        </p>

        <ol className="mt-14 divide-y divide-white/10 border-y border-white/10">
          {PRINCIPLES.map((p, i) => (
            <li key={p.title} className="flex gap-5 py-6">
              <span className="w-6 shrink-0 font-mono text-sm leading-7 text-action-emerald">{i + 1}</span>
              <div>
                <h2 className="text-xl font-bold leading-7">{p.title}</h2>
                <p className="mt-1 leading-relaxed text-white/70">{p.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <h2 className="mt-16 text-2xl font-bold">How it works</h2>
        <dl className="mt-6 space-y-5">
          {RHYTHM.map((r) => (
            <div key={r.when} className="sm:flex sm:gap-6">
              <dt className="w-44 shrink-0 font-semibold text-action-emerald">{r.when}</dt>
              <dd className="leading-relaxed text-white/70">{r.what}</dd>
            </div>
          ))}
        </dl>

        <Button asChild size="lg" className="mt-14 w-full bg-action-emerald text-[#09090b] normal-case hover:bg-action-emerald/90 sm:w-auto">
          <Link href="/dashboard">Start one experiment</Link>
        </Button>
      </div>
    </div>
  );
}
