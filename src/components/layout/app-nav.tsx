"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  BookOpen,
  Bot,
  CalendarDays,
  CalendarRange,
  House,
  Menu,
  PenLine,
  Settings,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  icon: React.ElementType;
  label: string;
  href: string;
}

const today: NavItem = { icon: House, label: "Today", href: "/dashboard" };
const log: NavItem = { icon: PenLine, label: "Log", href: "/dashboard/daily" };
const week: NavItem = { icon: CalendarDays, label: "Week", href: "/dashboard/weekly" };
const month: NavItem = { icon: CalendarRange, label: "Month", href: "/dashboard/monthly" };
const experiment: NavItem = { icon: Target, label: "Experiment", href: "/dashboard/sprint" };
const plan: NavItem = { icon: Sparkles, label: "Yearly plan", href: "/dashboard/planning" };
const exportAi: NavItem = { icon: Bot, label: "Export for AI", href: "/dashboard/export" };
const manifesto: NavItem = { icon: BookOpen, label: "Manifesto", href: "/docs" };
const settings: NavItem = { icon: Settings, label: "Settings", href: "/account/settings" };

const mainItems = [today, log, week, month, experiment];
const quietItems = [plan, exportAi, manifesto, settings];
const phoneTabs = [today, log, week, experiment];
const phoneMenuItems = [month, plan, exportAi, manifesto, settings];

const isActive = (href: string, pathname: string) =>
  href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-violet";

function SideLink({ item, pathname, quiet }: { item: NavItem; pathname: string; quiet?: boolean }) {
  const active = isActive(item.href, pathname);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3 rounded-lg px-3 text-[0.9375rem] transition-colors",
        focusRing,
        active
          ? "bg-focus-violet/15 font-medium text-white"
          : quiet
            ? "text-white/65 hover:bg-white/5 hover:text-white"
            : "text-white/80 hover:bg-white/5 hover:text-white"
      )}
    >
      <item.icon className={cn("h-5 w-5 shrink-0", active ? "text-focus-violet" : "text-white/55")} aria-hidden />
      {item.label}
    </Link>
  );
}

function PhoneMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const menuActive = phoneMenuItems.some((item) => isActive(item.href, pathname));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        className={cn(
          "relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-violet",
          menuActive ? "font-medium text-white" : "text-white/70"
        )}
      >
        {menuActive && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-focus-violet" />}
        <Menu className={cn("h-6 w-6", menuActive ? "text-focus-violet" : "text-white/55")} aria-hidden />
        Menu
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <DialogPrimitive.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-t border-white/10 bg-[#1B1B2A] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(0,0,0,0.5)] focus:outline-none">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" aria-hidden />
          <div className="mb-2 flex items-center justify-between px-1">
            <DialogPrimitive.Title className="text-base font-semibold text-white">Menu</DialogPrimitive.Title>
            <DialogPrimitive.Close
              className={cn("flex h-11 w-11 items-center justify-center rounded-lg text-white/70 hover:bg-white/5", focusRing)}
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">Other places in the app</DialogPrimitive.Description>
          <ul>
            {phoneMenuItems.map((item) => {
              const active = isActive(item.href, pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-14 items-center gap-4 rounded-xl px-3 text-base",
                      focusRing,
                      active ? "bg-focus-violet/15 font-medium text-white" : "text-white/85 active:bg-white/5"
                    )}
                  >
                    <item.icon className={cn("h-5 w-5", active ? "text-focus-violet" : "text-white/55")} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function AppNav() {
  const pathname = usePathname();

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-white/[0.08] bg-[#14141F] px-3 py-6 md:flex">
        <Link href="/dashboard" className={cn("mb-8 rounded px-3 font-serif text-2xl leading-none text-white", focusRing)}>
          Identity Shifter
        </Link>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {mainItems.map((item) => (
            <SideLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>
        <nav aria-label="More" className="mt-auto flex flex-col gap-1 border-t border-white/[0.08] pt-4">
          {quietItems.map((item) => (
            <SideLink key={item.href} item={item} pathname={pathname} quiet />
          ))}
        </nav>
      </aside>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(3.5rem+env(safe-area-inset-bottom))] items-stretch border-t border-white/[0.1] bg-[#14141F] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {phoneTabs.map((item) => {
          const active = isActive(item.href, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-violet",
                active ? "font-medium text-white" : "text-white/70"
              )}
            >
              {active && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-focus-violet" />}
              <item.icon className={cn("h-6 w-6", active ? "text-focus-violet" : "text-white/55")} aria-hidden />
              {item.label}
            </Link>
          );
        })}
        <PhoneMenu pathname={pathname} />
      </nav>
    </>
  );
}
