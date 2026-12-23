"use client";

import { useId } from "react";
import { FluidHoverItem, FluidHoverList } from "@/components/motion/fluid-hover-list";
import { OneChangeOption } from "@/lib/enums";
import { cn } from "@/lib/utils";
import { oneChangeLabel } from "./change-text";

const OPTIONS: { id: string; description: string }[] = [
  { id: OneChangeOption.CUT_SCOPE, description: "Fewer promises, or smaller ones." },
  { id: OneChangeOption.ADD_RECOVERY, description: "More sleep and more rest." },
  { id: OneChangeOption.FIX_MORNING, description: "No distractions in the first two hours." },
  { id: OneChangeOption.REMOVE_DISTRACTION, description: "One app or habit that drains you." },
  { id: OneChangeOption.KEEP_SAME, description: "Nothing needs to change." },
];

interface OneChangeSelectorProps {
  labelledBy: string;
  value: string;
  onChange: (val: string) => void;
}

export function OneChangeSelector({ labelledBy, value, onChange }: OneChangeSelectorProps) {
  const name = useId();
  return (
    <FluidHoverList pillRadius={8} className="diri-surface-2 rounded-2xl p-1.5">
      <div role="radiogroup" aria-labelledby={labelledBy} aria-required className="space-y-0.5">
        {OPTIONS.map((option) => {
          const checked = option.id === value;
          return (
            <FluidHoverItem
              as="label"
              key={option.id}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2",
                "has-focus-visible:outline-2 has-focus-visible:outline-focus",
                checked && "bg-fill-active"
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.id}
                checked={checked}
                onChange={() => onChange(option.id)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "size-4 shrink-0 rounded-full border transition-[border-width,border-color] duration-140 ease-diri",
                  checked ? "border-5 border-primary" : "border-ink-muted"
                )}
              />
              <span>
                <span className="diri-body block text-ink">{oneChangeLabel(option.id)}</span>
                <span className="diri-caption block text-ink-secondary">{option.description}</span>
              </span>
            </FluidHoverItem>
          );
        })}
      </div>
    </FluidHoverList>
  );
}
