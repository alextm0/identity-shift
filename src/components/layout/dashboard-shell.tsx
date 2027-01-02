import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AppNav } from "./app-nav";
import { LookBackNav } from "./look-back-nav";

interface ShellProps {
  children: ReactNode;
}

/** The sheet lies on the frame. A phone has no room for a frame, so there the sheet fills the screen. */
const sheet = "diri-frame overflow-x-clip bg-surface-1 diri-glow md:m-2 md:min-h-[calc(100svh-1rem)] md:rounded-2xl md:border md:border-border";

export function DashboardShell({ children }: ShellProps) {
  return (
    <div className="diri-shell flex min-h-svh flex-col max-md:bg-surface-1">
      <AppNav />
      <div className="flex flex-1 flex-col pb-[calc(var(--tabs-h)+0.75rem)] md:pb-0 md:pl-[var(--sidebar-w)] md:transition-[padding] md:duration-280 md:ease-diri print:p-0">
        {/* On a phone it fills the screen also when the page is short, or the glow would end in a hard edge */}
        <main className={cn(sheet, "px-4 py-6 max-md:flex-1 sm:px-6 md:ml-0 md:px-10 md:py-10")}>
          <LookBackNav />
          {children}
        </main>
      </div>
    </div>
  );
}

/** The same sheet without navigation, for guided flows. */
export function FocusShell({ children }: ShellProps) {
  return (
    <div className="diri-shell flex min-h-svh flex-col max-md:bg-surface-1">
      <main className={cn(sheet, "flex flex-1 flex-col px-4 py-6 sm:px-6 md:px-10 md:py-10")}>{children}</main>
    </div>
  );
}
