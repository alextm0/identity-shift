export function WheelLegend() {
    return (
        <div className="diri-caption flex justify-center gap-5 text-ink-secondary">
            <span className="flex items-center gap-2">
                <span aria-hidden className="size-3 rounded-xs border border-ink-muted bg-ink/8" />
                Now
            </span>
            <span className="flex items-center gap-2">
                <span aria-hidden className="h-0.5 w-4 rounded-full bg-primary" />
                Target
            </span>
        </div>
    );
}
