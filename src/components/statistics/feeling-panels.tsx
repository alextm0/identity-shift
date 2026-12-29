import { Moon, TrendingDown, TrendingUp } from "lucide-react";
import { ProgressBar } from "@/components/ui/progress-bar";
import { FeelingMark } from "@/components/days/feeling-mark";
import { ENOUGH_CHECK_INS, ENOUGH_DAYS, type FeelingStatistics, type GroupShare, type TagShare } from "@/use-cases/feeling-statistics";
import { GROUP_LABELS, type FeelingGroup } from "@/use-cases/import/feelings";

/** Where the four groups lie: energy goes up, pleasantness goes right. */
const PLACES: FeelingGroup[] = ["high-unpleasant", "high-pleasant", "low-unpleasant", "low-pleasant"];

function GroupTile({ share }: { share: GroupShare }) {
  return (
    <li className="relative min-h-28 overflow-hidden bg-surface-2 p-3.5">
      {/* The more check-ins, the lighter the square */}
      <span aria-hidden className="absolute inset-0 bg-fill-pressed" style={{ opacity: share.percent / 100 }} />
      <div className="relative">
        <p className="diri-display tabular-nums text-ink">{share.percent}%</p>
        <p className="diri-caption flex items-center gap-1.5 text-ink-secondary">
          <FeelingMark groups={[share.group]} />{GROUP_LABELS[share.group]}
        </p>
        {share.words.length > 0 && <p className="diri-caption mt-1.5 text-ink">{share.words.join(", ")}</p>}
      </div>
    </li>
  );
}

function Tags({ title, tags }: { title: string; tags: TagShare[] }) {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-col gap-3 p-4">
      <h3 className="diri-caption text-ink-secondary">{title}</h3>
      <ul className="flex flex-col gap-3">
        {tags.map((tag) => (
          <li key={tag.name} className="flex flex-col gap-1.5">
            <div className="diri-body flex items-baseline justify-between gap-4">
              <span className="min-w-0 wrap-anywhere text-ink">{tag.name}</span>
              <span className="shrink-0 tabular-nums text-ink-secondary">{tag.pleasant} of {tag.count}</span>
            </div>
            <ProgressBar label={`${tag.name}: ${tag.percent}% pleasant`} value={tag.percent} tone="neutral" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** How the person felt, from the check-ins they brought in. */
export function Feelings({ stats }: { stats: FeelingStatistics }) {
  const { checkIns, days, unsorted, groups, people, places, events, sleep } = stats;
  const change = stats.previousPleasantPercent === null || stats.pleasantPercent === null ? 0 : stats.pleasantPercent - stats.previousPleasantPercent;
  const Trend = change > 0 ? TrendingUp : TrendingDown;
  const enough = checkIns - unsorted >= ENOUGH_CHECK_INS && days >= ENOUGH_DAYS;
  const tagged = people.length + places.length + events.length > 0;
  return (
    <section aria-labelledby="feelings-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 id="feelings-title" className="diri-title text-ink">How you felt</h2>
        <p className="diri-caption flex items-center gap-3 tabular-nums text-ink-secondary">
          {enough && change !== 0 && (
            <span className="flex items-center gap-1">
              <Trend className="size-4" strokeWidth={2} aria-hidden />
              <span className="sr-only">Pleasant check-ins {change > 0 ? "up" : "down"} by </span>{Math.abs(change)}%
            </span>
          )}
          {checkIns} {checkIns === 1 ? "check-in" : "check-ins"}
        </p>
      </div>
      {enough && (
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border">
          {PLACES.map((place) => <GroupTile key={place} share={groups.find(({ group }) => group === place)!} />)}
        </ul>
      )}
      {enough && tagged && (
        <div className="diri-surface-2 divide-y divide-border rounded-2xl">
          <Tags title="With" tags={people} />
          <Tags title="At" tags={places} />
          <Tags title="During" tags={events} />
        </div>
      )}
      {sleep && (
        <p className="diri-body flex items-center gap-2 tabular-nums text-ink">
          <Moon className="size-5 text-ink-secondary" strokeWidth={1.75} aria-hidden />
          <span className="sr-only">Sleep on average: </span>{(Math.round(sleep.hours * 10) / 10).toString()} h
        </p>
      )}
      {unsorted > 0 && (
        <p className="diri-caption text-ink-secondary">{unsorted} {unsorted === 1 ? "check-in has a word" : "check-ins have words"} this page cannot sort yet.</p>
      )}
    </section>
  );
}
