import { cn } from "@/lib/utils";

/**
 * Draws a saved signature in the theme's ink. Only the shape of the picture counts,
 * so one that was signed in light ink also shows on a light surface.
 */
export function SignatureImage({ src, className }: { src: string; className?: string }) {
    const shape = `url(${JSON.stringify(src)}) left center / contain no-repeat`;
    return (
        <div
            role="img"
            aria-label="Signature"
            className={cn("bg-ink", className)}
            style={{ mask: shape, WebkitMask: shape }}
        />
    );
}
