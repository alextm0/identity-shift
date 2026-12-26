"use client";

import { useEffect } from "react";
import { useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { SPRING_SHEET } from "@/lib/motion/springs";

/** Near the top the bar always stands in full. */
const TOP = 48;
/** How far the page moves until the bar has stepped back as far as it goes. */
const TRAVEL = 120;
const SETTLE_MS = 140;

/**
 * The phone tabs step back a little as the page is read down, and come forward on the way up. They follow
 * the page itself instead of switching between two looks, and every tab stays in reach.
 */
export function useTabsRecede(pathname: string) {
  const still = useReducedMotion();
  const away = useMotionValue(0);
  const smooth = useSpring(away, SPRING_SHEET);

  useEffect(() => {
    away.set(0);
    if (still) return;
    let last = window.scrollY;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      // iOS bounces past both ends, which is not a change of direction
      const end = Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);
      const y = Math.min(Math.max(window.scrollY, 0), end);
      away.set(y < TOP ? 0 : Math.min(1, Math.max(0, away.get() + (y - last) / TRAVEL)));
      last = y;
      // It never rests halfway
      clearTimeout(settle);
      settle = setTimeout(() => away.set(away.get() > 0.5 ? 1 : 0), SETTLE_MS);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(settle);
      window.removeEventListener("scroll", onScroll);
    };
  }, [away, pathname, still]);

  return {
    style: {
      scale: useTransform(smooth, [0, 1], [1, 0.84]),
      y: useTransform(smooth, [0, 1], [0, 6]),
    },
    /** To its full size at once, for a finger that comes down on it. */
    comeForward: () => away.set(0),
  };
}
