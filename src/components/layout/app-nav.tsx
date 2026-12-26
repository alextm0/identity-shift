"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { PanelLeft, Search } from "lucide-react";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";
import { useScrub } from "@/components/motion/use-scrub";
import { Tooltip } from "@/components/ui/tooltip";
import { useModKey } from "@/hooks/use-mod-key";
import { indexAt, tick } from "@/lib/motion/gestures";
import { useThemeStore } from "@/lib/theme/use-theme-store";
import { cn } from "@/lib/utils";
import { coreItems, isActive, lookBackItems, phoneTabs, sideItems, type NavItem } from "./nav-items";
import { toggleSidebar, useSidebarRail } from "./sidebar-state";
import { useTabsRecede } from "./use-tabs-recede";

const openPalette = () => useThemeStore.getState().openPalette("root");

const sideRow = "diri-body diri-focus flex h-[var(--row-h)] w-full items-center gap-2.5 overflow-hidden rounded-lg px-3 rail:gap-0";
const sideIcon = "size-4 shrink-0";

/** Names the icon while the sidebar is folded. */
function RailTip({ label, children }: { label: string; children: React.ReactNode }) {
  const rail = useSidebarRail();
  return (
    <Tooltip content={label} side="right" disabled={!rail}>
      {children}
    </Tooltip>
  );
}

function SideLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(item, pathname);
  return (
    <li>
      <RailTip label={item.label}>
        <FluidHoverItem
          as={Link}
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={cn(sideRow, active ? "bg-fill-active text-ink" : "text-ink-secondary hover:text-ink")}
        >
          <item.icon className={sideIcon} strokeWidth={1.75} aria-hidden />
          <span className="truncate rail:sr-only">{item.label}</span>
        </FluidHoverItem>
      </RailTip>
    </li>
  );
}

function Sidebar({ pathname }: { pathname: string }) {
  const rail = useSidebarRail();
  const mod = useModKey();
  const foldLabel = rail ? "Open sidebar" : "Fold sidebar";

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--sidebar-w)] flex-col overflow-x-hidden overflow-y-auto overscroll-contain py-4 pr-3 pl-[calc(0.75rem+env(safe-area-inset-left))] transition-[width] duration-280 ease-diri md:flex print:hidden">
      <div className="mb-4 flex h-9 shrink-0 items-center justify-between gap-2">
        <Link href="/dashboard" className="diri-focus truncate rounded-md px-3 font-medium text-ink rail:hidden">
          Identity Shifter
        </Link>
        <Tooltip content={foldLabel} side="right">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-expanded={!rail}
            aria-label={foldLabel}
            className="diri-focus flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-fill-hover hover:text-ink rail:w-10"
          >
            <PanelLeft className={sideIcon} strokeWidth={1.75} aria-hidden />
          </button>
        </Tooltip>
      </div>

      <FluidHoverList pillRadius={8} className="flex flex-auto shrink-0 flex-col">
        <RailTip label="Search">
          <FluidHoverItem
            as="button"
            type="button"
            onClick={openPalette}
            aria-keyshortcuts="Meta+K Control+K"
            className={cn(sideRow, "mb-3 text-ink-muted hover:text-ink")}
          >
            <Search className={sideIcon} strokeWidth={1.75} aria-hidden />
            <span className="flex-1 truncate text-left rail:sr-only">Search</span>
            <kbd className="diri-kbd rail:hidden" aria-hidden>{mod === "⌘" ? "⌘K" : "Ctrl K"}</kbd>
          </FluidHoverItem>
        </RailTip>
        <nav aria-label="Main">
          <ul className="space-y-0.5">
            {coreItems.map((item) => (
              <SideLink key={item.href} item={item} pathname={pathname} />
            ))}
          </ul>
          {/* Folded, a line stands where the heading was */}
          <p id="look-back-heading" className="diri-caption mt-4 mb-1 px-3 text-ink-muted rail:sr-only">Look back</p>
          <div aria-hidden className="mx-3 my-2 hidden border-t border-border rail:block" />
          <ul aria-labelledby="look-back-heading" className="space-y-0.5">
            {lookBackItems.map((item) => (
              <SideLink key={item.href} item={item} pathname={pathname} />
            ))}
          </ul>
        </nav>
        <nav aria-label="More" className="mt-auto pt-4">
          <ul className="space-y-0.5">
            {sideItems.map((item) => (
              <SideLink key={item.href} item={item} pathname={pathname} />
            ))}
          </ul>
        </nav>
      </FluidHoverList>
    </aside>
  );
}

/** The guided plan has its own buttons at the foot of the screen, and its own way out. */
const HAS_OWN_BAR = ["/dashboard/planning"];

/**
 * The phone tabs float over the page as a pill of glass, one icon each. The round highlight moves as soon as
 * a finger comes down, and follows one that slides along the bar.
 */
function PhoneTabs({ pathname }: { pathname: string }) {
  const recede = useTabsRecede(pathname);
  const tabs = useRef<HTMLDivElement>(null);
  const here = phoneTabs.find((item) => isActive(item, pathname))?.href ?? null;

  // Where the highlight goes while a page is on its way, or while a finger is choosing
  const [going, setGoing] = useState<{ href: string; from: string } | null>(null);
  const [under, setUnder] = useState<string | null>(null);
  const finger = useRef<string | null>(null);
  // A tap is answered once the page has changed, so it is forgotten with the page it was made on
  if (going && going.from !== pathname) setGoing(null);
  const shown = under ?? (going?.from === pathname ? going.href : here);

  const items = () => [...(tabs.current?.querySelectorAll<HTMLElement>("[data-tab]") ?? [])];
  const settle = () => {
    finger.current = null;
    setUnder(null);
  };
  const slide = useScrub({
    onScrub: (x, y) => {
      const next = items()[indexAt(x, y, items().map((item) => item.getBoundingClientRect()))]?.dataset.tab ?? null;
      if (next === finger.current) return;
      if (finger.current) tick();
      finger.current = next;
      setUnder(next);
    },
    onEnd: () => {
      const chosen = finger.current;
      settle();
      if (chosen !== here) items().find((item) => item.dataset.tab === chosen)?.click();
    },
    onCancel: settle,
  });

  if (HAS_OWN_BAR.includes(pathname)) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[var(--tabs-bottom)] z-40 flex justify-center px-3 md:hidden print:hidden">
      <motion.nav aria-label="Main" style={recede} className="diri-glass pointer-events-auto h-[var(--tabs-size)] w-full max-w-84 origin-bottom rounded-full">
        <div
          ref={tabs}
          {...slide}
          onPointerUp={(event) => {
            slide.onPointerUp(event);
            // After the click, if there is one: lifted beside the tab it came down on, nothing was chosen
            setTimeout(() => setUnder(null), 0);
          }}
          onPointerCancel={() => {
            slide.onPointerCancel();
            setUnder(null);
          }}
          className="flex h-full touch-pan-y touch-pinch-zoom items-center px-1.5"
        >
          {phoneTabs.map((item) => {
            const lit = shown === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                // Settings comes whole ahead of the tap, so it opens at once
                prefetch={item.href === "/account/settings" ? true : undefined}
                data-tab={item.href}
                draggable={false}
                aria-current={item.href === here ? "page" : undefined}
                onPointerDown={(event) => event.isPrimary && event.button === 0 && setUnder(item.href)}
                onClick={() => setGoing({ href: item.href, from: pathname })}
                className="diri-focus flex h-full min-w-0 flex-1 items-center justify-center rounded-full select-none [-webkit-touch-callout:none] focus-visible:-outline-offset-2"
              >
                <span
                  data-tab-pill={lit || undefined}
                  className={cn(
                    "flex size-11.5 items-center justify-center rounded-full transition-[background-color,color,scale] duration-140 ease-diri",
                    lit ? "bg-primary text-primary-foreground" : "text-ink"
                  )}
                >
                  <item.icon className="size-6" strokeWidth={lit ? 2 : 1.75} aria-hidden />
                </span>
                <span className="sr-only">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </motion.nav>
    </div>
  );
}

export function AppNav() {
  const pathname = usePathname();

  return (
    <>
      <Sidebar pathname={pathname} />
      <PhoneTabs pathname={pathname} />
    </>
  );
}
