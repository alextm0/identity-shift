import { cn } from "@/lib/utils";

/** The five levels, from empty to full. */
export const ENERGY_WORDS = ["Drained", "Low", "Okay", "Good", "Charged"];

const TONES = ["fill-status-danger", "fill-status-waiting", "fill-status-waiting", "fill-status-active", "fill-status-active"];

/** A battery that stands up and fills with the energy of a day. Without `lit` it steps back, for one that is not chosen. */
export function EnergyBattery({ level, lit = true, className }: { level: number; lit?: boolean; className?: string }) {
  const height = 3 + Math.round(level) * 3;
  return (
    <svg viewBox="0 0 16 26" aria-hidden className={cn("h-5 w-auto shrink-0 overflow-visible", className)}>
      <rect x="5" y="0.5" width="6" height="3" rx="1" className={lit ? "fill-ink-secondary" : "fill-ink-muted"} />
      <rect x="1" y="3" width="14" height="22" rx="4" fill="none" strokeWidth="1.5" className={lit ? "stroke-ink-secondary" : "stroke-ink-muted"} />
      <rect
        x="3.25" y={22.75 - height} width="9.5" height={height} rx="2"
        className={cn("transition-opacity duration-140", TONES[Math.round(level) - 1], !lit && "opacity-45")}
      />
    </svg>
  );
}
