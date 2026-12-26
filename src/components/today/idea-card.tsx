"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Quote } from "lucide-react";
import { PrincipleArt } from "@/components/principles/principle-art";
import { PRINCIPLES } from "@/lib/content/manifesto";
import { cn } from "@/lib/utils";

interface IdeaCardProps {
  /** Which principle comes first today. */
  first: number;
  /** What the person said about the goal they work on. It comes before everything else. */
  words?: { why: string; goal: string } | null;
}

const SLIDE = "flex w-full shrink-0 snap-center flex-col gap-4 p-5";

/** The end of Today: the person's own reason, then one principle a day. The others are a swipe away. */
export function IdeaCard({ first, words }: IdeaCardProps) {
  const track = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const ideas = PRINCIPLES.map((_, i) => PRINCIPLES[(first + i) % PRINCIPLES.length]);
  const names = [...(words ? ["Your reason"] : []), ...ideas.map((idea) => idea.title)];

  const go = (i: number) => {
    const list = track.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list?.scrollTo({ left: i * list.clientWidth, behavior: still ? "auto" : "smooth" });
  };

  return (
    <section aria-label="Ideas to keep in mind" className="overflow-hidden rounded-2xl border border-border bg-surface-2 bg-linear-135 from-primary/16 to-60% to-transparent pb-1">
      <ul
        ref={track}
        tabIndex={0}
        aria-label="Ideas"
        onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => clientWidth > 0 && setAt(Math.round(scrollLeft / clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:-outline-offset-2 [&::-webkit-scrollbar]:hidden"
      >
        {words && (
          <li className={SLIDE}>
            <span aria-hidden className="flex h-9 items-center text-primary"><Quote className="size-8 fill-current" strokeWidth={0} /></span>
            <Link href="/dashboard/year" className="block rounded-lg">
              <p className="diri-title wrap-anywhere text-pretty text-ink">{words.why}</p>
              <p className="diri-body mt-1 wrap-anywhere text-ink-secondary">{words.goal}</p>
            </Link>
          </li>
        )}
        {ideas.map((idea) => (
          <li key={idea.id} className={SLIDE}>
            <PrincipleArt id={idea.id} />
            <div>
              <p className="diri-title text-ink">{idea.title}</p>
              <p className="diri-body mt-1 text-pretty text-ink-secondary">{idea.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex justify-center">
        {names.map((name, i) => (
          <button key={name} type="button" aria-label={name} aria-current={i === at || undefined} onClick={() => go(i)} className="diri-focus flex h-9 w-6 items-center justify-center rounded-full pointer-coarse:h-11">
            <span className={cn("h-1.5 rounded-full transition-[width,background-color] duration-180", i === at ? "w-4 bg-primary" : "w-1.5 bg-ink-muted/50")} />
          </button>
        ))}
      </div>
    </section>
  );
}
