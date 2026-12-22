import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const primary = "bg-primary text-primary-foreground hover:bg-primary/90"
const outline = "border border-border-strong text-ink hover:bg-fill-hover active:bg-fill-pressed"

const buttonVariants = cva(
    "diri-focus inline-flex shrink-0 select-none items-center justify-center gap-[var(--control-gap)] whitespace-nowrap rounded-lg font-medium transition-[background-color,border-color,color,opacity,scale] duration-140 ease-diri active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:shrink-0",
    {
        variants: {
            variant: {
                default: primary,
                destructive: "bg-status-danger text-status-danger-fg hover:bg-status-danger/90",
                outline,
                secondary: "bg-fill-active text-ink hover:bg-fill-pressed",
                ghost: "text-ink-secondary hover:bg-fill-hover hover:text-ink active:bg-fill-pressed",
                link: "text-link underline-offset-4 hover:underline",
                /** Old names, until every screen is ported. */
                glass: outline,
                violet: primary,
            },
            size: {
                default: "diri-body h-[var(--control-h)] px-[var(--control-pad-x)]",
                sm: "diri-caption h-[var(--control-h-sm)] px-3",
                lg: "diri-body h-11 px-5",
                icon: "size-[var(--control-h)]",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
        },
    }
)

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
    asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant, size, asChild = false, ...props }, ref) => {
        const Component = asChild ? Slot : "button"
        return <Component className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />
    }
)
Button.displayName = "Button"

export { Button, buttonVariants }
