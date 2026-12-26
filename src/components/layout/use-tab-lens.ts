"use client";

import { useEffect, useRef } from "react";
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, useVelocity } from "framer-motion";
import { SPRING_HOVER, SPRING_SHEET } from "@/lib/motion/springs";

/** Where the lens was last. Settings has its own layout, and the lens must not jump when the bar is built anew there. */
let last: number | null = null;

/**
 * The piece of glass that lies over one tab. Places are counted in tabs: 0 is the first one, 1.5 is halfway
 * between the second and the third. `index` is the tab it belongs on, -1 for none.
 */
export function useTabLens(index: number) {
  const still = useReducedMotion();
  const at = useMotionValue(last ?? Math.max(index, 0));
  const speed = useVelocity(at);
  const held = useRef(false);
  useMotionValueEvent(at, "change", (place) => {
    last = place;
  });

  const goTo = (place: number, spring: typeof SPRING_HOVER | typeof SPRING_SHEET) => {
    if (still) at.jump(place);
    else animate(at, place, spring);
  };

  useEffect(() => {
    if (held.current || index < 0) return;
    if (still) {
      at.jump(index);
      return;
    }
    const glide = animate(at, index, SPRING_SHEET);
    return () => glide.stop();
  }, [at, index, still]);

  // Like a drop: longer and flatter the faster it goes
  const pull = useTransform(speed, (v) => (still ? 0 : Math.min(Math.abs(v) / 60, 0.22)));

  return {
    style: {
      x: useTransform(at, (place) => `${place * 100}%`),
      scaleX: useTransform(pull, (p) => 1 + p),
      scaleY: useTransform(pull, (p) => 1 - p * 0.5),
    },
    /** It stays under the finger. */
    follow: (place: number) => {
      held.current = true;
      goTo(place, SPRING_HOVER);
    },
    letGo: (place: number) => {
      held.current = false;
      if (place >= 0) goTo(place, SPRING_SHEET);
    },
  };
}
