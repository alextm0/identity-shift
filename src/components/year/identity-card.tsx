import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Who the person wants to be at the end of the year: the first thing to see, and the way to the whole plan. */
export function IdentityCard({ year, text, href }: { year: number; text: string; href?: string }) {
  const words = (
    <span className="min-w-0 flex-1">
      <span className="diri-caption block font-medium text-link">In December {year}, I’m the kind of person who…</span>
      <span className="mt-1.5 line-clamp-6 block text-[19px] leading-[1.35] font-medium tracking-[-0.015em] wrap-anywhere text-pretty text-ink">{text}</span>
    </span>
  );
  const look = "flex items-center gap-3 rounded-2xl border border-border bg-surface-2 bg-linear-135 from-primary/24 to-primary/4 p-5";
  if (!href) return <p className={look}>{words}</p>;
  return (
    <Link href={href} className={`${look} diri-focus transition-[scale] duration-140 ease-diri active:scale-[0.99]`}>
      {words}
      <span className="sr-only">. The whole {year} plan</span>
      <ChevronRight className="size-5 shrink-0 text-link" strokeWidth={1.75} aria-hidden />
    </Link>
  );
}
