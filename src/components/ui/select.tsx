"use client"

import * as React from "react"
import * as SelectPrimitive from "@radix-ui/react-select"
import { Check, ChevronDown } from "lucide-react"

import { useSwipeDown } from "@/components/motion/use-swipe-down"
import { SheetHandle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

/** So that pulling the list down can close it: Radix has no button for that. */
const CloseList = React.createContext<() => void>(() => {})

function Select({ open, defaultOpen, onOpenChange, ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
    const [own, setOwn] = React.useState(defaultOpen ?? false)
    const change = (next: boolean) => {
        setOwn(next)
        onOpenChange?.(next)
    }
    return (
        <CloseList.Provider value={() => change(false)}>
            <SelectPrimitive.Root {...props} open={open ?? own} onOpenChange={change} />
        </CloseList.Provider>
    )
}

const SelectGroup = SelectPrimitive.Group

const SelectValue = SelectPrimitive.Value

const SelectTrigger = React.forwardRef<
    React.ElementRef<typeof SelectPrimitive.Trigger>,
    React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
    <SelectPrimitive.Trigger
        ref={ref}
        className={cn(
            "diri-field flex h-[var(--control-h)] items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 text-left data-[placeholder]:text-ink-muted [&>span]:truncate",
            className
        )}
        {...props}
    >
        {children}
        <SelectPrimitive.Icon asChild>
            <ChevronDown className="size-4 shrink-0 text-ink-muted" />
        </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
))
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName

/** A small list by its field on a wide screen, a sheet at the foot of a phone. */
const SelectContent = React.forwardRef<
    React.ElementRef<typeof SelectPrimitive.Content>,
    React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = "popper", sideOffset = 6, ...props }, ref) => {
    const close = React.useContext(CloseList)
    const [sheet, setSheet] = React.useState<HTMLDivElement | null>(null)
    React.useImperativeHandle(ref, () => sheet!, [sheet])
    // Radix takes the list away at once when it closes, so it goes down first
    useSwipeDown(sheet, { onDismiss: close, slideOff: 180 })

    return (
        <SelectPrimitive.Portal>
            <SelectPrimitive.Content
                ref={setSheet}
                className={cn(
                    "diri-select diri-surface-3 diri-shadow-2 relative z-50 min-w-32 overflow-hidden rounded-2xl text-ink [--sheet-handle-gap:0px] md:diri-popover",
                    className
                )}
                position={position}
                sideOffset={sideOffset}
                {...props}
            >
                <SheetHandle />
                <SelectPrimitive.Viewport
                    className={cn(
                        "p-1.5",
                        position === "popper" &&
                        "w-full min-w-[calc(var(--radix-select-trigger-width)-2px)]"
                    )}
                >
                    {children}
                </SelectPrimitive.Viewport>
            </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
    )
})
SelectContent.displayName = SelectPrimitive.Content.displayName

const SelectLabel = React.forwardRef<
    React.ElementRef<typeof SelectPrimitive.Label>,
    React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(({ className, ...props }, ref) => (
    <SelectPrimitive.Label
        ref={ref}
        className={cn("diri-caption px-2.5 py-1.5 text-ink-muted", className)}
        {...props}
    />
))
SelectLabel.displayName = SelectPrimitive.Label.displayName

const SelectItem = React.forwardRef<
    React.ElementRef<typeof SelectPrimitive.Item>,
    React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
    <SelectPrimitive.Item
        ref={ref}
        className={cn(
            "diri-body relative flex min-h-[var(--row-h)] w-full cursor-default select-none items-center rounded-lg py-1.5 pl-2.5 pr-9 text-ink outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-fill-active data-[disabled]:opacity-50",
            className
        )}
        {...props}
    >
        <span className="absolute right-2.5 flex size-4 items-center justify-center">
            <SelectPrimitive.ItemIndicator>
                <Check className="size-4" />
            </SelectPrimitive.ItemIndicator>
        </span>

        <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
))
SelectItem.displayName = SelectPrimitive.Item.displayName

const SelectSeparator = React.forwardRef<
    React.ElementRef<typeof SelectPrimitive.Separator>,
    React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(({ className, ...props }, ref) => (
    <SelectPrimitive.Separator
        ref={ref}
        className={cn("-mx-1.5 my-1.5 h-px bg-border", className)}
        {...props}
    />
))
SelectSeparator.displayName = SelectPrimitive.Separator.displayName

export {
    Select,
    SelectGroup,
    SelectValue,
    SelectTrigger,
    SelectContent,
    SelectLabel,
    SelectItem,
    SelectSeparator,
}
