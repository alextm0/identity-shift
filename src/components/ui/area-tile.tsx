"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { Select, SelectContent, SelectItem } from "@/components/ui/select";
import { areaLook } from "@/lib/life-areas";
import { cn } from "@/lib/utils";
import { dimensionsForPreset, type AnyLifeDimension, type WheelPreset } from "@/lib/validators/yearly-review";

/** The picture of a part of life. The name has to be next to it or read out by whoever uses it. */
export function AreaTile({ area, className }: { area?: string | null; className?: string }) {
  const { icon: Icon } = areaLook(area);
  return (
    <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/16 text-link", !area && "bg-fill-active text-ink-secondary", className)}>
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  );
}

const NONE = "none";

/** The same picture, and a tap on it changes the area. */
export function AreaSelect({ area, preset = "classic", label, onChange }: { area?: AnyLifeDimension; preset?: WheelPreset; label: string; onChange: (area?: AnyLifeDimension) => void }) {
  const dims = dimensionsForPreset(preset);
  const options: (AnyLifeDimension | undefined)[] = area && !dims.includes(area)
    ? [...dims, area, undefined]
    : [...dims, undefined];

  return (
    <Select value={area ?? NONE} onValueChange={(next) => onChange(next === NONE ? undefined : (next as AnyLifeDimension))}>
      <SelectPrimitive.Trigger aria-label={label} className="diri-focus flex size-11 shrink-0 items-center justify-center rounded-xl transition-[scale] duration-140 active:scale-95">
        <AreaTile area={area} />
      </SelectPrimitive.Trigger>
      <SelectContent align="start">
        {options.map((option) => {
          const { icon: Icon, label: name } = areaLook(option);
          return (
            <SelectItem key={option ?? NONE} value={option ?? NONE}>
              <span className="flex items-center gap-3"><Icon className="size-5 text-link" strokeWidth={1.75} aria-hidden />{name}</span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
