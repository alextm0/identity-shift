"use client";

import { useCallback, useEffect, useState } from "react";

const TOP = 48;
const DOWN = 64;
const UP = 20;

/**
 * True while the person reads down the page, so the phone tabs can make room.
 * Scrolling up, the top of the page and a new page bring them back.
 */
export function useFoldedTabs(pathname: string): [boolean, () => void] {
  const [state, setState] = useState({ pathname, folded: false });
  const folded = state.folded && state.pathname === pathname;

  useEffect(() => {
    let turn = window.scrollY; // where the current direction began
    let last = turn;
    const onScroll = () => {
      // iOS bounces past both ends, which is not a change of direction
      const end = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.min(Math.max(window.scrollY, 0), Math.max(end, 0));
      if ((y > last) !== (last > turn)) turn = last;
      last = y;
      if (y < TOP || turn - y > UP) setState((s) => (s.folded ? { pathname, folded: false } : s));
      else if (y - turn > DOWN) setState((s) => (s.folded && s.pathname === pathname ? s : { pathname, folded: true }));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  // The save button of the log moves into the freed room
  useEffect(() => {
    document.documentElement.toggleAttribute("data-tabs-folded", folded);
    return () => document.documentElement.removeAttribute("data-tabs-folded");
  }, [folded]);

  return [folded, useCallback(() => setState({ pathname, folded: false }), [pathname])];
}
