"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Menu, PanelLeft, Search, X } from "lucide-react";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";
import { Tooltip } from "@/components/ui/tooltip";
import { useModKey } from "@/hooks/use-mod-key";
import { useThemeStore } from "@/lib/theme/use-theme-store";
import { cn } from "@/lib/utils";
import { coreItems, isActive, lookBackItems, phoneMenuItems, phoneTabs, quietItems, type NavItem } from "./nav-items";
import { toggleSidebar, useSidebarRail } from "./sidebar-state";
import { useFoldedTabs } from "./use-folded-tabs";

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
            {quietItems.map((item) => (
              <SideLink key={item.href} item={item} pathname={pathname} />
            ))}
          </ul>
        </nav>
      </FluidHoverList>
    </aside>
  );
}

const tab = "diri-micro diri-focus flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-ink transition-colors focus-visible:-outline-offset-2";

const menuRow = "diri-subtitle diri-focus flex h-12 w-full items-center gap-4 rounded-lg px-3 active:bg-fill-pressed";

function PhoneMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const menuActive = phoneMenuItems.some((item) => isActive(item, pathname));

  const search = () => {
    setOpen(false);
    openPalette();
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger className={cn(tab, menuActive && "bg-fill-active")}>
        <Menu className="size-5" strokeWidth={1.75} aria-hidden />
        Menu
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="diri-overlay fixed inset-0 z-50 bg-backdrop" />
        <DialogPrimitive.Content className="diri-sheet diri-shadow-3 fixed inset-x-0 bottom-0 z-50 max-h-[85svh] overflow-y-auto overscroll-contain rounded-t-2xl border-t border-border-strong bg-surface-5 px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-ink outline-none">
          <div className="mb-1 flex items-center justify-between pl-3">
            <DialogPrimitive.Title className="diri-title">Menu</DialogPrimitive.Title>
            <DialogPrimitive.Close
              className="diri-focus flex size-11 items-center justify-center rounded-lg text-ink-muted active:bg-fill-pressed"
              aria-label="Close menu"
            >
              <X className="size-5" strokeWidth={1.75} aria-hidden />
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">Other places in the app</DialogPrimitive.Description>
          <ul>
            {phoneMenuItems.map((item) => {
              const active = isActive(item, pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(menuRow, active && "bg-fill-active")}
                  >
                    <item.icon className="size-5 text-ink-muted" strokeWidth={1.75} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li className="mt-1 border-t border-border pt-1">
              <button type="button" onClick={search} className={menuRow}>
                <Search className="size-5 text-ink-muted" strokeWidth={1.75} aria-hidden />
                Search
              </button>
            </li>
          </ul>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** The phone tabs float over the page as a pill of glass. Reading down folds them into one round button. */
function PhoneTabs({ pathname }: { pathname: string }) {
  const [folded, unfold] = useFoldedTabs(pathname);
  const tabs = useRef<HTMLDivElement>(null);
  const Current = phoneTabs.find((item) => isActive(item, pathname))?.icon ?? Menu;

  const open = () => {
    flushSync(unfold);
    // The button is gone now, so its focus goes to the tab it stood for
    (tabs.current?.querySelector<HTMLElement>("[aria-current=page]") ?? tabs.current?.querySelector("a"))?.focus({ preventScroll: true });
  };

  return (
    <nav
      aria-label="Main"
      className={cn(
        "diri-glass fixed bottom-[var(--tabs-bottom)] left-[calc(0.75rem+env(safe-area-inset-left))] z-40 h-16 overflow-hidden rounded-full transition-[width] duration-280 ease-diri md:hidden print:hidden",
        folded ? "w-16" : "w-[var(--tabs-w)]"
      )}
    >
      <div
        ref={tabs}
        inert={folded}
        className={cn("flex h-full w-[calc(var(--tabs-w)-2px)] items-stretch p-1 transition-opacity duration-140", folded && "opacity-0")}
      >
        {phoneTabs.map((item) => {
          const active = isActive(item, pathname);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn(tab, active && "bg-fill-active")}>
              <item.icon className="size-5" strokeWidth={1.75} aria-hidden />
              {item.label}
            </Link>
          );
        })}
        <PhoneMenu pathname={pathname} />
      </div>
      <button
        type="button"
        inert={!folded}
        onClick={open}
        aria-label="Show navigation"
        className={cn(
          "diri-focus absolute inset-0 flex items-center justify-center rounded-full text-ink transition-opacity duration-140 focus-visible:-outline-offset-2",
          !folded && "pointer-events-none opacity-0"
        )}
      >
        <Current className="size-6" strokeWidth={1.75} aria-hidden />
      </button>
    </nav>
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
