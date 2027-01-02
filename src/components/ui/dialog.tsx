"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useKeyboardInset } from "@/components/motion/use-keyboard-inset";
import { useSwipeDown } from "@/components/motion/use-swipe-down";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "diri-overlay fixed inset-0 z-50 bg-backdrop",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

/** The bar a phone sheet is pulled by. */
const SheetHandle = () => (
  <div data-sheet-handle aria-hidden="true" className="diri-sheet-handle md:hidden">
    <span />
  </div>
);

/** A dialog in the middle of a wide screen, a sheet at the foot of a phone that can be pulled down. */
const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    /** Pulling it down does not close it, because what was typed would be lost. */
    keepOnSwipe?: boolean;
  }
>(({ className, children, keepOnSwipe, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) => {
  const openedFrom = React.useRef<Element | null>(null);
  const backdrop = React.useRef<HTMLDivElement>(null);
  const close = React.useRef<HTMLButtonElement>(null);
  const [sheet, setSheet] = React.useState<HTMLDivElement | null>(null);
  React.useImperativeHandle(ref, () => sheet!, [sheet]);
  useSwipeDown(sheet, { onDismiss: () => close.current?.click(), keep: keepOnSwipe, backdrop });
  useKeyboardInset(sheet);

  return (
    <DialogPortal>
      <DialogOverlay ref={backdrop} />
      <DialogPrimitive.Content
        ref={setSheet}
        onOpenAutoFocus={(event) => {
          openedFrom.current = document.activeElement;
          onOpenAutoFocus?.(event);
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          // Radix only knows its own trigger, and most of our dialogs open from plain state.
          if (event.defaultPrevented || !(openedFrom.current instanceof HTMLElement)) return;
          event.preventDefault();
          openedFrom.current.focus();
        }}
        className={cn(
          "diri-surface-5 diri-shadow-3 fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto overscroll-contain rounded-2xl p-5 text-ink outline-none [--sheet-pad:1.25rem] sm:p-6 sm:[--sheet-pad:1.5rem] md:diri-dialog",
          "max-md:diri-sheet max-md:inset-x-0 max-md:bottom-[var(--kb-inset,0px)] max-md:top-auto max-md:mx-auto max-md:max-h-[calc(100dvh-var(--kb-inset,0px)-3rem)] max-md:w-full max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-b-none max-md:pb-[calc(var(--sheet-pad)+max(0px,env(safe-area-inset-bottom)-var(--kb-inset,0px)))]",
          className
        )}
        {...props}
      >
        <SheetHandle />
        {children}
        <DialogPrimitive.Close
          ref={close}
          className="diri-focus absolute right-2 top-2 z-20 inline-flex size-9 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-fill-hover hover:text-ink pointer-coarse:size-11"
        >
          <X className="size-4" aria-hidden="true" />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col gap-1.5 pr-8",
      className
    )}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("diri-title text-ink", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("diri-body text-ink-secondary", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  SheetHandle,
};

