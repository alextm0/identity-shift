import { cn } from "@/lib/utils";

export interface Figure {
  label: string;
  value: string | number;
  /** What the value is measured against, for example "of 7" */
  unit: string;
  note?: string;
}

/** The numbers of a week or a month, side by side. */
export function Figures({ label, figures }: { label: string; figures: Figure[] }) {
  return (
    <dl
      aria-label={label}
      className={cn(
        "grid gap-px overflow-hidden rounded-2xl border border-border bg-border",
        figures.length === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"
      )}
    >
      {figures.map((figure) => (
        <div key={figure.label} className="bg-surface-2 px-2.5 py-3.5 sm:px-4">
          <dt className="diri-caption text-ink-secondary">{figure.label}</dt>
          <dd className="mt-1">
            <span className="diri-display text-ink">{figure.value}</span>{" "}
            <span className="diri-body ml-0.5 whitespace-nowrap text-ink-secondary">{figure.unit}</span>
            {figure.note && <span className="diri-caption block text-ink-secondary">{figure.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
