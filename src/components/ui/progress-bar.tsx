import { cn } from "@/lib/utils";

interface ProgressBarProps {
  /** Says what is measured and how far it is, for screen readers. */
  label: string;
  /** 0 to 100 */
  value: number;
  tone?: "active" | "waiting" | "danger" | "neutral";
  className?: string;
}

const TONES = {
  active: "bg-status-active",
  waiting: "bg-status-waiting",
  danger: "bg-status-danger",
  neutral: "bg-ink-secondary",
};

export function ProgressBar({ label, value, tone = "active", className }: ProgressBarProps) {
  const width = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(width)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-1 overflow-hidden rounded-full bg-fill-active", className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-280 ease-diri", TONES[tone])} style={{ width: `${width}%` }} />
    </div>
  );
}
