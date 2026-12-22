import { cn } from "@/lib/utils";

interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /** Lifts the panel off the page a little. */
  hoverGlow?: boolean;
}

export function GlassPanel({ children, className, hoverGlow = false, ...props }: GlassPanelProps) {
  return (
    <div className={cn("diri-surface-2 rounded-2xl", hoverGlow && "diri-shadow-1", className)} {...props}>
      {children}
    </div>
  );
}
