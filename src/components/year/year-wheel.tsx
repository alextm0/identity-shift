import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { areaLook } from "@/lib/life-areas";
import { cn } from "@/lib/utils";
import { detectWheelPreset, dimensionsForPreset, type AnyLifeDimension } from "@/lib/validators/yearly-review";

type Wheel = Record<string, number>;

interface YearWheelProps {
  start?: Wheel | null;
  /** From the review at the end of the year. */
  end?: Wheel | null;
  target?: Wheel | null;
}

const filled = (wheel?: Wheel | null) => (wheel && Object.keys(wheel).length > 0 ? wheel : null);

/** Where each part of life began, where it should go, and where it ended up. */
export function YearWheel({ start: rawStart, end: rawEnd, target: rawTarget }: YearWheelProps) {
  const start = filled(rawStart);
  const end = filled(rawEnd);
  const target = filled(rawTarget);
  const now = end ?? start;
  if (!now) return null;

  const dims = dimensionsForPreset(detectWheelPreset(now));
  const values = Object.fromEntries(dims.map((d) => [d, now[d] ?? 5]));
  const targets = target ? Object.fromEntries(dims.map((d) => [d, target[d] ?? values[d]])) : undefined;

  return (
    <section aria-labelledby="wheel-title" className="space-y-3">
      <h2 id="wheel-title" className="diri-title text-ink">Wheel of life</h2>
      <div className="diri-surface-2 rounded-2xl p-3">
        <div className="mx-auto max-w-md">
          <WheelOfLife values={values} targetValues={targets} useDimensionLabels />
        </div>
        {/* The picture shows where it stands and where it should go. How far it came needs a second look. */}
        {start && end && (
          <ul className="mt-4 space-y-3 border-t border-border pt-4">
            {dims.map((d) => <Moved key={d} area={d} from={start[d] ?? 5} to={end[d] ?? 5} />)}
          </ul>
        )}
      </div>
    </section>
  );
}

const percent = (score: number) => `${((score - 1) / 9) * 100}%`;

/** From where an area began to where it ended, on a line from 1 to 10. */
function Moved({ area, from, to }: { area: AnyLifeDimension; from: number; to: number }) {
  const { icon: Icon, label } = areaLook(area);
  return (
    <li className="flex items-center gap-3">
      <Icon className="size-4.5 shrink-0 text-ink-secondary" strokeWidth={1.75} aria-hidden />
      <span className="sr-only">{label}: from {from} to {to}</span>
      <span aria-hidden className="relative h-1.5 flex-1 rounded-full bg-fill-active">
        <span
          className={cn("absolute inset-y-0 rounded-full", to >= from ? "bg-status-active" : "bg-status-danger")}
          style={{ left: percent(Math.min(from, to)), right: `calc(100% - ${percent(Math.max(from, to))})` }}
        />
        <span className="absolute top-1/2 size-3 -translate-1/2 rounded-full border-2 border-surface-2 bg-ink" style={{ left: percent(to) }} />
      </span>
      <span aria-hidden className={cn("diri-caption w-7 text-right font-medium tabular-nums", to > from ? "text-status-active-ink" : to < from ? "text-status-danger-ink" : "text-ink-muted")}>
        {to > from ? `+${to - from}` : to - from}
      </span>
    </li>
  );
}
