"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { MessageSquare, PanelLeft, Search } from "lucide-react";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";
import { useScrub } from "@/components/motion/use-scrub";
import { Tooltip } from "@/components/ui/tooltip";
import { GO_KEYS, useGoShortcuts } from "@/hooks/use-go-shortcuts";
import { useModKey } from "@/hooks/use-mod-key";
import { useFeedbackStore } from "@/lib/feedback/use-feedback-store";
import { indexAt, tick } from "@/lib/motion/gestures";
import { useThemeStore } from "@/lib/theme/use-theme-store";
import { cn } from "@/lib/utils";
import { coreItems, isActive, lookBackItems, phoneTabs, sideItems, type NavItem } from "./nav-items";
import { toggleSidebar, useSidebarRail } from "./sidebar-state";
import { useTabLens } from "./use-tab-lens";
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
  const letter = Object.keys(GO_KEYS).find((key) => GO_KEYS[key] === item.href)?.toUpperCase();
  return (
    <li>
      <RailTip label={item.label}>
        <FluidHoverItem
          as={Link}
          href={item.href}
          aria-current={active ? "page" : undefined}
          aria-keyshortcuts={letter}
          className={cn(sideRow, active ? "bg-fill-active text-ink" : "text-ink-secondary hover:text-ink")}
        >
          <item.icon className={sideIcon} strokeWidth={1.75} aria-hidden />
          <span className="flex-1 truncate rail:sr-only">{item.label}</span>
          {letter && <kbd className="diri-kbd hidden pointer-fine:inline-flex items-center justify-center min-w-5 rail:!hidden after:content-[attr(data-key)]" data-key={letter} aria-hidden />}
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
            <li>
              <RailTip label="Feedback">
                <FluidHoverItem
                  as="button"
                  type="button"
                  onClick={() => useFeedbackStore.getState().openFeedback()}
                  className={cn(sideRow, "text-ink-secondary hover:text-ink")}
                >
                  <MessageSquare className={sideIcon} strokeWidth={1.75} aria-hidden />
                  <span className="truncate rail:sr-only">Feedback</span>
                </FluidHoverItem>
              </RailTip>
            </li>
            {sideItems.map((item) => (
              <SideLink key={item.href} item={item} pathname={pathname} />
            ))}
          </ul>
        </nav>
      </FluidHoverList>
    </aside>
  );
}

/** These have their own button at the foot of the screen, and their own way out. */
const HAS_OWN_BAR = ["/dashboard/planning", "/dashboard/finish", "/dashboard/daily"];

/** A finger that has gone this far up from the bar has changed its mind. */
const LETS_GO = 80;

/**
 * The phone tabs float over the page as a bar of glass, one icon each. A lens of glass lies over the current one.
 * It lifts as soon as a finger comes down, stays under it along the bar, and opens the tab it is let go on.
 */
function PhoneTabs({ pathname }: { pathname: string }) {
  const { style: recede, comeForward } = useTabsRecede(pathname);
  const tabs = useRef<HTMLDivElement>(null);
  const here = phoneTabs.findIndex((item) => isActive(item, pathname));

  // Where the lens goes while a page is on its way, or while a finger is choosing
  const [going, setGoing] = useState<{ to: number; from: string } | null>(null);
  const [under, setUnder] = useState<number | null>(null);
  const finger = useRef(here);
  // A tap is answered once the page has changed, so it is forgotten with the page it was made on
  if (going && going.from !== pathname) setGoing(null);
  const shown = under ?? (going?.from === pathname ? going.to : here);
  const lens = useTabLens(shown);

  const items = () => [...(tabs.current?.querySelectorAll<HTMLElement>("[data-tab]") ?? [])];
  const slide = useScrub({
    anyDirection: true,
    onScrub: (x, y) => {
      const boxes = items().map((item) => item.getBoundingClientRect());
      const first = boxes[0];
      const isAway = y < first.top - LETS_GO;
      const next = isAway ? here : indexAt(x, first.top + first.height / 2, boxes);
      const place = (x - first.left) / first.width - 0.5;
      lens.follow(isAway ? Math.max(here, 0) : Math.min(Math.max(place, 0), boxes.length - 1));
      if (next === finger.current) return;
      tick();
      finger.current = next;
      setUnder(next);
    },
    onEnd: () => {
      const chosen = finger.current;
      lens.letGo(chosen);
      if (chosen !== here) items()[chosen]?.click();
    },
    onCancel: () => lens.letGo(here),
  });

  if (HAS_OWN_BAR.includes(pathname)) return null;

  return (
    <>
      {/* Soft fade so scrolling content recedes cleanly behind the floating glass dock */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-24 bg-gradient-to-t from-surface-1 via-surface-1/85 to-transparent md:hidden print:hidden"
      />
      <div className="pointer-events-none fixed inset-x-0 bottom-[var(--tabs-bottom)] z-40 flex justify-center px-3 md:hidden print:hidden">
      <motion.nav aria-label="Main" style={recede} className="diri-glass pointer-events-auto h-[var(--tabs-size)] w-full max-w-88 origin-bottom rounded-full px-1">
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
          // A finger that rests on a tab is about to slide, and wants no menu for a link
          onContextMenu={(event) => under !== null && event.preventDefault()}
          className="relative flex h-full touch-none items-center"
        >
          <motion.span aria-hidden style={{ ...lens.style, width: `${100 / phoneTabs.length}%` }} className="pointer-events-none absolute inset-y-1 left-0">
            <span data-held={under !== null || undefined} className={cn("diri-lens block size-full rounded-full", shown < 0 && "opacity-0")} />
          </motion.span>
          {phoneTabs.map((item, i) => {
            const lit = shown === i;
            return (
              <Link
                key={item.href}
                href={item.href}
                // Settings comes whole ahead of the tap, so it opens at once
                prefetch={item.href === "/account/settings" ? true : undefined}
                data-tab={item.href}
                data-lit={lit || undefined}
                draggable={false}
                aria-current={i === here ? "page" : undefined}
                onPointerDown={(event) => {
                  if (!event.isPrimary || event.button !== 0) return;
                  comeForward();
                  finger.current = i;
                  setUnder(i);
                }}
                onClick={() => setGoing({ to: i, from: pathname })}
                className="diri-focus relative flex h-full min-w-0 flex-1 items-center justify-center rounded-full select-none [-webkit-touch-callout:none] focus-visible:-outline-offset-2"
              >
                <item.icon
                  className={cn(
                    "size-6 transition-[color,scale] duration-140 ease-diri",
                    lit && under === null ? "text-primary-foreground" : "text-ink",
                    lit && under !== null && "scale-120"
                  )}
                  strokeWidth={lit ? 2 : 1.75}
                  aria-hidden
                />
                <span className="sr-only">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </motion.nav>
      </div>
    </>
  );
}

export function AppNav() {
  const pathname = usePathname();
  useGoShortcuts();

  return (
    <>
      <Sidebar pathname={pathname} />
      <PhoneTabs pathname={pathname} />
    </>
  );
}
