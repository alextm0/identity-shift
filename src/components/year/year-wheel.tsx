import { WheelOfLife } from "@/components/ui/WheelOfLife";
import { DIMENSION_LABELS, LIFE_DIMENSIONS } from "@/lib/validators/yearly-review";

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

  const values = Object.fromEntries(LIFE_DIMENSIONS.map((d) => [d, now[d] ?? 5]));
  const targets = target ? Object.fromEntries(LIFE_DIMENSIONS.map((d) => [d, target[d] ?? values[d]])) : undefined;
  const columns = [
    { label: "Start", wheel: start },
    { label: "End", wheel: end },
    { label: "Target", wheel: target },
  ].filter((c): c is { label: string; wheel: Wheel } => c.wheel !== null);

  return (
    <section aria-labelledby="wheel-title" className="space-y-3">
      <h2 id="wheel-title" className="diri-title text-ink">Wheel of life</h2>
      <div className="diri-surface-2 rounded-2xl p-2">
        <div className="mx-auto max-w-md">
          <WheelOfLife values={values} targetValues={targets} useDimensionLabels />
        </div>
        {/* With only two rings the picture already has both numbers */}
        {columns.length > 2 && <table className="diri-caption mt-2 w-full tabular-nums">
          <thead>
            <tr className="text-ink-muted">
              <th scope="col" className="px-2 py-1.5 text-left font-normal">Area</th>
              {columns.map((c) => <th key={c.label} scope="col" className="w-14 px-2 py-1.5 text-right font-normal">{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {LIFE_DIMENSIONS.map((d) => (
              <tr key={d} className="border-t border-border">
                <th scope="row" className="px-2 py-1.5 text-left font-normal text-ink">{DIMENSION_LABELS[d]}</th>
                {columns.map((c) => <td key={c.label} className="px-2 py-1.5 text-right text-ink-secondary">{c.wheel[d] ?? "–"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>}
      </div>
    </section>
  );
}
