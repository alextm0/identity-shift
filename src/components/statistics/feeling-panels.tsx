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
    <div className="space-y-3 p-4">
      <h3 className="diri-caption text-ink-secondary">{title}</h3>
      <ul className="space-y-3">
        {tags.map((tag) => (
          <li key={tag.name} className="space-y-1.5">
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

function compared({ pleasantPercent: now, previousPleasantPercent: before }: FeelingStatistics) {
  if (before === null) return "";
  return now === before ? ", the same as the 28 days before" : `, ${now > before ? "up" : "down"} from ${before}% in the 28 days before`;
}

/** How the person felt, from the check-ins they brought in. */
export function Feelings({ stats }: { stats: FeelingStatistics }) {
  const { checkIns, days, unsorted, groups, people, places, events, sleep } = stats;
  const enough = checkIns - unsorted >= ENOUGH_CHECK_INS && days >= ENOUGH_DAYS;
  const tagged = people.length + places.length + events.length > 0;
  return (
    <section aria-labelledby="feelings-title" className="space-y-3">
      <div>
        <h2 id="feelings-title" className="diri-title text-ink">How you felt</h2>
        <p className="diri-body tabular-nums text-ink-secondary">
          {checkIns} {checkIns === 1 ? "check-in" : "check-ins"} on {days} {days === 1 ? "day" : "days"}
          {enough ? `. ${stats.pleasantPercent}% pleasant${compared(stats)}.` : ". Too few to say more."}
        </p>
      </div>
      {enough && (
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border">
          {PLACES.map((place) => <GroupTile key={place} share={groups.find(({ group }) => group === place)!} />)}
        </ul>
      )}
      {enough && tagged && (
        <div className="space-y-2">
          <div className="diri-surface-2 divide-y divide-border rounded-2xl">
            <Tags title="With" tags={people} />
            <Tags title="At" tags={places} />
            <Tags title="During" tags={events} />
          </div>
          <p className="diri-caption text-ink-secondary">Pleasant check-ins out of all with that tag. It goes together, which does not mean one causes the other.</p>
        </div>
      )}
      {sleep && (
        <p className="diri-body tabular-nums text-ink-secondary">
          You slept {(Math.round(sleep.hours * 10) / 10).toString()} hours on average, over {sleep.nights} {sleep.nights === 1 ? "night" : "nights"} with a number.
        </p>
      )}
      {unsorted > 0 && (
        <p className="diri-caption text-ink-secondary">{unsorted} {unsorted === 1 ? "check-in has a word" : "check-ins have words"} this page cannot sort yet.</p>
      )}
    </section>
  );
}
