import { PromiseIcon } from "@/components/today/promise-icon";
import type { PromiseColor, PromiseIconName } from "@/lib/promise-look";
import { cn } from "@/lib/utils";
import type { DayPromiseState } from "@/use-cases/days";

const LOOKS: Record<DayPromiseState, string> = {
  kept: "bg-hue-fill text-white",
  missed: "bg-fill-active text-ink-muted",
  unknown: "bg-fill-active text-ink-muted",
  open: "bg-hue/18 text-hue",
  skipped: "bg-fill-hover text-ink-muted",
};
const SIZES = { sm: ["size-7 rounded-lg", "size-4"], md: ["size-10 rounded-xl", "size-5"] };

interface PromiseChipProps {
  color: PromiseColor;
  icon: PromiseIconName;
  state?: DayPromiseState;
  size?: keyof typeof SIZES;
}

/** A promise as its picture: in its colour when it was kept, grey when it was not, and pale while it is open. */
export function PromiseChip({ color, icon, state = "open", size = "sm" }: PromiseChipProps) {
  const [box, picture] = SIZES[size];
  return (
    <span data-hue={color} aria-hidden className={cn("flex shrink-0 items-center justify-center", box, LOOKS[state])}>
      <PromiseIcon name={icon} className={picture} />
    </span>
  );
}
