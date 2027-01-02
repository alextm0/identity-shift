"use client";

import type { ReactNode } from "react";
import { useWidgets } from "@/components/look/look-provider";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { KeptTotal } from "@/use-cases/kept-total";
import { cn } from "@/lib/utils";

const SIZE = 120;
const STROKE = 11;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

export interface HeroFact {
  /** For screen readers, and as a tip: the picture says it to everyone else. */
  label: string;
  icon: ReactNode;
  value: ReactNode;
}

interface KeptHeroProps {
  /** "December in numbers" */
  label: string;
  total: KeptTotal;
  /** The share in the time before, to show which way it goes. */
  before?: number | null;
  facts?: HeroFact[];
}

/** The one number that a page of the past is about, as a ring, with a few smaller ones beside it. */
export function KeptHero({ label, total, before, facts = [] }: KeptHeroProps) {
  const percent = Math.min(100, total.percent ?? 0);
  const change = before != null && total.percent !== null ? total.percent - before : 0;
  const Trend = change > 0 ? TrendingUp : TrendingDown;
  const widgets = useWidgets();
  if (widgets) {
    return (
      <section aria-label={label} className="diri-surface-2 space-y-4 rounded-2xl p-5">
        <div className="flex items-end justify-between gap-3 tabular-nums">
          <p>
            <span className="text-[56px] leading-none font-bold tracking-tight text-ink">{total.kept}</span>{" "}
            <span className="diri-body text-ink-secondary">of {total.target} kept</span>
          </p>
          <p className="diri-title text-ink">
            {percent}%<span className="sr-only"> kept</span>
            {change !== 0 && (
              <span className={cn("diri-body ml-2 inline-flex items-center gap-1", change > 0 ? "text-status-active-ink" : "text-status-waiting-ink")}>
                <Trend className="size-4" strokeWidth={2} aria-hidden />
                <span aria-hidden>{Math.abs(change)}</span>
                <span className="sr-only">{change > 0 ? "up" : "down"} from {before}%</span>
              </span>
            )}
          </p>
        </div>
        <span aria-hidden className="block h-3 overflow-hidden rounded-full bg-fill-active">
          <span className="block h-full rounded-full bg-status-active transition-[width] duration-500 ease-diri" style={{ width: `${percent}%` }} />
        </span>
        {facts.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {facts.map(({ label: name, icon, value }) => (
              <li key={name} className="min-w-0 space-y-1">
                <span className="flex items-center gap-1.5 text-ink-secondary">{icon}<span className="diri-title tabular-nums text-ink">{value}</span></span>
                <span className="diri-micro block text-ink-secondary">{name}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }
  return (
    <section aria-label={label} className="flex items-center gap-5 sm:gap-7">
      <span className="relative flex size-30 shrink-0 items-center justify-center">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full -rotate-90" fill="none" strokeWidth={STROKE} aria-hidden>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} className="stroke-fill-active" />
          {percent > 0 && (
            <circle
              cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeLinecap="round"
              strokeDasharray={`${(percent / 100) * LENGTH} ${LENGTH}`}
              className="stroke-status-active transition-[stroke-dasharray] duration-280 ease-diri"
            />
          )}
        </svg>
        <span className="text-[34px] leading-10 font-semibold tracking-tight tabular-nums text-ink">
          {percent}<span className="text-[17px] text-ink-secondary">%</span><span className="sr-only"> kept</span>
        </span>
      </span>
      <div className="min-w-0 space-y-3">
        <p className="tabular-nums">
          <span className="diri-display text-ink">{total.kept}</span>{" "}
          <span className="diri-body text-ink-secondary">of {total.target} kept</span>
          {change !== 0 && (
            <span className={cn("diri-body ml-2 inline-flex items-center gap-1 align-baseline", change > 0 ? "text-status-active-ink" : "text-status-waiting-ink")}>
              <Trend className="size-4 self-center" strokeWidth={2} aria-hidden />
              <span aria-hidden>{Math.abs(change)}</span>
              <span className="sr-only">{change > 0 ? "up" : "down"} from {before}%</span>
            </span>
          )}
        </p>
        {facts.length > 0 && (
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {facts.map(({ label: name, icon, value }) => (
              <li key={name} title={name} className="flex items-center gap-1.5 text-ink-secondary">
                {icon}
                <span className="sr-only">{name}: </span>
                <span className="diri-title tabular-nums text-ink">{value}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
