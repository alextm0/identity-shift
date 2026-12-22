import type { SprintWithDetails } from "@/lib/types";
import { SprintCard } from "@/components/sprints/sprint-card";

export function SprintHistory({ sprints }: { sprints: SprintWithDetails[] }) {
  const ended = sprints.filter((sprint) => !sprint.active);
  if (ended.length === 0) return null;

  return (
    <section aria-labelledby="history-title" className="space-y-3">
      <h2 id="history-title" className="diri-title text-ink">Earlier experiments</h2>
      <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
        {ended.map((sprint) => (
          <SprintCard key={sprint.id} sprint={sprint} />
        ))}
      </ul>
    </section>
  );
}
