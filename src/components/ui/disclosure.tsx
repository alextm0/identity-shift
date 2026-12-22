"use client";

import { useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { SPRING_SHEET } from "@/lib/motion/springs";
import { cn } from "@/lib/utils";

export function DisclosureChevron({ open }: { open: boolean }) {
    return (
        <ChevronDown
            className={cn("size-4 shrink-0 text-ink-muted transition-[rotate] duration-280 ease-diri", open && "rotate-180")}
            strokeWidth={1.75}
            aria-hidden
        />
    );
}

/** Opens and closes its content by height. */
export function Collapse({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
    return (
        <AnimatePresence initial={false}>
            {open && (
                <motion.div
                    id={id}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={SPRING_SHEET}
                    className="overflow-hidden"
                >
                    {children}
                </motion.div>
            )}
        </AnimatePresence>
    );
}

/** One row of a panel that opens in place. */
export function Disclosure({ title, detail, children }: { title: string; detail?: ReactNode; children: ReactNode }) {
    const [open, setOpen] = useState(false);
    const id = useId();

    return (
        <div>
            <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                aria-controls={open ? id : undefined}
                className="diri-body flex min-h-12 w-full items-center justify-between gap-4 px-4 py-2 text-left text-ink transition-colors duration-140 hover:bg-fill-hover focus-visible:rounded-2xl focus-visible:-outline-offset-2"
            >
                {title}
                <span className="flex items-center gap-2 text-ink-muted">
                    {detail}
                    <DisclosureChevron open={open} />
                </span>
            </button>
            <Collapse id={id} open={open}>
                <div className="px-4 pb-4 pt-1">{children}</div>
            </Collapse>
        </div>
    );
}
