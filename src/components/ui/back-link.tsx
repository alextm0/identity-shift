import type { ComponentProps } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Has a fill, so that its edge and not its words stand on the line of the page. */
export const BACK_LOOK = "rounded-full pr-4 pl-2.5 text-ink";

/** The way back, the same on every page that has one. */
export function BackLink({ label, className, ...props }: ComponentProps<typeof Link> & { label: string }) {
  return (
    <Button asChild variant="secondary" className={cn(BACK_LOOK, className)}>
      <Link {...props}>
        <ChevronLeft className="size-5" strokeWidth={2} aria-hidden />
        {label}
      </Link>
    </Button>
  );
}
