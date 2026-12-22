"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";

/** Rows that lead to other screens. */
export function LinkList({ links }: { links: { href: string; label: string }[] }) {
  return (
    <FluidHoverList pillRadius={8} className="diri-surface-2 rounded-2xl p-1.5">
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <FluidHoverItem
              as={Link}
              href={link.href}
              className="diri-body diri-focus flex h-11 items-center justify-between gap-4 rounded-lg px-2.5 text-ink"
            >
              {link.label}
              <ChevronRight className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden />
            </FluidHoverItem>
          </li>
        ))}
      </ul>
    </FluidHoverList>
  );
}
