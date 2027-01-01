"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { lookBackItems } from "./nav-items";

/**
 * The four ways to look back, one tap from each other. It sits in the shell, so it stays put while one
 * of them loads. The sidebar has them all, so only a phone needs this.
 */
export function LookBackNav() {
  const pathname = usePathname();
  // Not inside one of them: a review has its own way out
  if (!lookBackItems.some((item) => item.href === pathname)) return null;

  return (
    <nav aria-label="Look back" className="mb-5 md:hidden print:hidden">
      <ul className="diri-surface-2 grid grid-cols-4 gap-0.5 rounded-xl p-0.5">
        {lookBackItems.map((item) => {
          const active = item.href === pathname;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "diri-caption diri-focus flex h-11 font-medium items-center justify-center rounded-lg transition-colors duration-140",
                  active ? "bg-fill-active text-ink" : "text-ink-secondary active:bg-fill-pressed"
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
