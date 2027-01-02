'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

/** One letter goes to a page, from anywhere in the app. */
export const GO_KEYS: Record<string, string> = {
  t: '/dashboard',
  d: '/dashboard/days',
  w: '/dashboard/weekly',
  m: '/dashboard/monthly',
  s: '/dashboard/statistics',
  e: '/dashboard/sprint',
  y: '/dashboard/year',
  f: '/dashboard/finish',
};

/** Pages that save on the way out through their own links, which a key would pass by. */
const OWN_WAY_OUT = ['/dashboard/daily', '/dashboard/planning'];

export function useGoShortcuts() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.repeat || event.isComposing) return;
      const href = GO_KEYS[event.key.toLowerCase()];
      if (!href || href === pathname || OWN_WAY_OUT.some((page) => pathname.startsWith(page))) return;
      // Never out of a field, from under a sheet, or away from something not saved yet
      if ((event.target as Element).closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"], [data-unsaved]')) return;
      event.preventDefault();
      router.push(href);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [router, pathname]);
}
