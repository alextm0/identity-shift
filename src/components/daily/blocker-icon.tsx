import { BatteryLow, Clock, CloudLightning, Frown, type LucideIcon } from 'lucide-react';
import { BLOCKERS, type BlockerTag } from '@/lib/blockers';

const ICONS: Partial<Record<BlockerTag, LucideIcon>> = {
  energy: BatteryLow,
  time: Clock,
  motivation: Frown,
  external: CloudLightning,
};

/** What got in the way, as the same picture everywhere. */
export function BlockerIcon({ value, className }: { value: string; className?: string }) {
  const Icon = ICONS[value as BlockerTag] ?? CloudLightning;
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}

/** Older days hold words that can no longer be chosen. */
export const blockerLabel = (value: string) =>
  BLOCKERS.find((blocker) => blocker.value === value)?.label ?? value.replace(/_/g, ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
