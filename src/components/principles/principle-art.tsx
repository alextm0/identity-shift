import { Check } from "lucide-react";
import type { Principle } from "@/lib/content/manifesto";
import { cn } from "@/lib/utils";

const FULL = "bg-primary";
const FAINT = "bg-primary/20";
const OPEN = "border-2 border-primary/60";

/** Seven days in the squares the whole app uses. */
const Squares = ({ looks }: { looks: string[] }) => (
  <span className="flex gap-1.5">
    {looks.map((look, i) => <span key={i} className={cn("size-6 rounded-[6px]", look)} />)}
  </span>
);

const ART: Record<Principle["id"], React.ReactNode> = {
  // A bar from the first day to the last
  experiment: (
    <span className="relative flex h-6 w-45 items-center">
      <span className="h-2.5 w-full overflow-hidden rounded-full bg-primary/20"><span className="block h-full w-2/5 rounded-full bg-primary" /></span>
      <span className="absolute left-2/5 size-6 -translate-x-1/2 rounded-full border-[5px] border-primary bg-surface-2" />
    </span>
  ),
  record: (
    <span className="flex gap-2">
      <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Check className="size-5" strokeWidth={3} /></span>
      <span className={cn("size-9 rounded-lg", OPEN)} />
    </span>
  ),
  miss: <Squares looks={[FULL, FULL, FULL, OPEN, FULL, FULL, FULL]} />,
  proof: (
    <span className="flex w-45 flex-col gap-2">
      <span className="h-2.5 w-full rounded-full bg-primary" />
      <span className="h-2.5 w-3/5 rounded-full bg-primary/40" />
    </span>
  ),
  few: (
    <span className="flex gap-2">
      {[FULL, FULL, FULL, FAINT, FAINT].map((look, i) => <span key={i} className={cn("h-9 w-7 rounded-lg", look)} />)}
    </span>
  ),
  change: <Squares looks={[FAINT, FAINT, FAINT, FAINT, FAINT, FAINT, FULL]} />,
};

/** What a principle says, drawn with the app's own marks. */
export function PrincipleArt({ id, className }: { id: Principle["id"]; className?: string }) {
  return <span aria-hidden className={cn("flex h-9 items-center", className)}>{ART[id]}</span>;
}
