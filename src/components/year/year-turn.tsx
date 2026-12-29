import Link from "next/link";
import { Check, ChevronRight, Flag, FlaskConical, History, type LucideIcon } from "lucide-react";
import type { YearSteps } from "@/use-cases/year-steps";
import { cn } from "@/lib/utils";

const SIZE = 48;
const STROKE = 4;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/** How far along it is, around what it is. */
function StepRing({ icon: Icon, share }: { icon: LucideIcon; share: number }) {
  const done = share >= 1;
  return (
    <span aria-hidden className="relative flex size-9 shrink-0 items-center justify-center">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} fill="none" strokeWidth={STROKE} className="absolute inset-0 size-full -rotate-90">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} className="stroke-fill-active" />
        {share > 0 && (
          <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeLinecap="round" strokeDasharray={`${share * LENGTH} ${LENGTH}`} className={done ? "stroke-status-active" : "stroke-primary"} />
        )}
      </svg>
      {done ? <Check className="size-5 text-status-active-ink" strokeWidth={2.5} /> : <Icon className="size-5 text-ink" strokeWidth={1.75} />}
    </span>
  );
}

const TILE = "diri-focus diri-surface-2 flex min-h-18 items-center gap-2 rounded-2xl px-2.5 py-3 transition-[background-color,scale] duration-140 ease-diri hover:bg-fill-hover active:scale-[0.98]";
const spoken = (share: number) => (share >= 1 ? "done" : share > 0 ? `${Math.round(share * 100)} percent done` : "not started");

/** The turn of the year: review the old one, plan the next, then start on it. Rings show how far each is. */
export function YearTurn({ steps, className }: { steps: YearSteps; className?: string }) {
  const { reviewYear, planningYear, review, plan, attach } = steps;
  if (review >= 1 && plan >= 1 && !attach) return null;
  const tiles = [
    { label: `Review ${reviewYear}`, icon: History, share: review, href: review >= 1 ? `/review/${reviewYear}` : "/review" },
    { label: `Plan ${planningYear}`, icon: Flag, share: plan, href: plan >= 1 ? "/dashboard/planning/view" : "/dashboard/planning" },
  ];

  return (
    // eslint-disable-next-line ff/current-page -- the tiles are next steps, not a menu
    <nav aria-label={`From ${reviewYear} to ${planningYear}`} className={cn("grid grid-cols-2 gap-3", className)}>
      {tiles.map(({ label, icon, share, href }) => (
        <Link key={href} href={href} className={TILE}>
          <StepRing icon={icon} share={share} />
          <span className="diri-body min-w-0 font-medium whitespace-nowrap text-ink">{label}<span className="sr-only">, {spoken(share)}</span></span>
        </Link>
      ))}
      {plan >= 1 && attach && (
        <Link href={attach === "none" ? "/dashboard/start" : "/dashboard/sprint"} className={cn(TILE, "col-span-2")}>
          <StepRing icon={FlaskConical} share={0} />
          <span className="diri-body min-w-0 flex-1 font-medium text-ink">
            {{ running: `Link your experiment to a ${planningYear} goal`, over: "Decide about your last experiment", none: `Start on a ${planningYear} goal` }[attach]}
          </span>
          <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
        </Link>
      )}
    </nav>
  );
}
