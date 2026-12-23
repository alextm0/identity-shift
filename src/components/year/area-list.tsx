import { ratingLine, type Area } from "@/use-cases/areas";

const Rating = ({ area }: { area: Area }) => {
  const line = ratingLine(area);
  return line && <span className="diri-caption shrink-0 tabular-nums text-ink-secondary">{line}</span>;
};

/** One area of life that has a goal: its name and rating above whatever belongs to it. */
export function AreaBlock({ area, open, children }: { area: Area; open: boolean; children: React.ReactNode }) {
  return (
    <li className="space-y-4 p-4 sm:p-5">
      <div>
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="diri-subtitle text-ink">{area.label}</h3>
          <Rating area={area} />
        </div>
        {/* Each goal says so itself when there never was one */}
        {open && area.served === "before" && <p className="diri-caption text-ink-secondary">No experiment is running</p>}
      </div>
      {children}
    </li>
  );
}

/** The areas nothing was planned for. Only a list: an empty area can be a choice. */
export function QuietAreas({ areas, title }: { areas: Area[]; title: string }) {
  if (areas.length === 0) return null;
  return (
    <section aria-labelledby="quiet-title" className="diri-surface-2 space-y-2 rounded-2xl p-4 sm:p-5">
      <h3 id="quiet-title" className="diri-subtitle text-ink">{title}</h3>
      <ul className="space-y-1.5">
        {areas.map((area) => (
          <li key={area.label} className="flex items-baseline justify-between gap-4">
            <span className="diri-body text-ink">{area.label}</span>
            <Rating area={area} />
          </li>
        ))}
      </ul>
    </section>
  );
}
