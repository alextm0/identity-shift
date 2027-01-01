"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import { DIMENSION_LABELS, type AnyLifeDimension } from "@/lib/validators/yearly-review";
import { WEAK_DIMENSION_THRESHOLD, STRONG_DIMENSION_THRESHOLD, WHEEL_MIN_VALUE, WHEEL_MAX_VALUE } from "@/lib/constants/thresholds";

interface WheelOfLifeProps {
  values: Record<string, number>;
  targetValues?: Record<string, number>;
  highlightedArea?: string | null;
  showWeakStrong?: boolean;
  /** Moves the target values when there are any, otherwise the values. */
  interactive?: boolean;
  onChange?: (dimension: string, value: number) => void;
  useDimensionLabels?: boolean;
}

const WIDTH = 400;
const HEIGHT = 304;
const CX = WIDTH / 2;
const CY = HEIGHT / 2;
const RADIUS = 120;
const LABEL_RADIUS = RADIUS + 9;

const DOT_COLORS = {
  weak: "fill-status-waiting",
  strong: "fill-status-active",
  normal: "fill-primary",
};

const clamp = (value: number) => Math.max(WHEEL_MIN_VALUE, Math.min(WHEEL_MAX_VALUE, value));
const onSpoke = (angle: number, distance: number) => ({
  x: CX + distance * Math.cos(angle),
  y: CY + distance * Math.sin(angle),
});
const outline = (spokes: { angle: number }[], scores: number[]) =>
  spokes.map(({ angle }, i) => {
    const { x, y } = onSpoke(angle, (scores[i] / WHEEL_MAX_VALUE) * RADIUS);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ");

/** The box hangs outwards from the rim, so a long name wraps instead of leaving the picture. */
function labelPlace(angle: number) {
  const { x, y } = onSpoke(angle, LABEL_RADIUS);
  const side = Math.abs(Math.cos(angle)) < 0.1 ? "middle" : Math.cos(angle) > 0 ? "right" : "left";
  const top = `${(y / HEIGHT) * 100}%`;
  if (side === "middle") {
    return { side, style: { top, left: 0, right: 0, translate: Math.sin(angle) < 0 ? "0 -100%" : undefined } };
  }
  const inset = `${((side === "right" ? x : WIDTH - x) / WIDTH) * 100}%`;
  return { side, style: { top, [side === "right" ? "left" : "right"]: inset, translate: "0 -50%" } };
}

export function WheelOfLife({
  values,
  targetValues,
  highlightedArea,
  showWeakStrong = false,
  interactive = false,
  onChange,
  useDimensionLabels = false,
}: WheelOfLifeProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ dimension: string; isTap: boolean } | null>(null);
  const [activeDimension, setActiveDimension] = useState<string | null>(null);

  const step = (Math.PI * 2) / Object.keys(values).length;
  const spokes = Object.keys(values).map((dimension, i) => {
    const value = values[dimension] || 0;
    return {
      dimension,
      label: (useDimensionLabels && DIMENSION_LABELS[dimension as AnyLifeDimension]) || dimension,
      angle: i * step - Math.PI / 2,
      value,
      target: targetValues ? targetValues[dimension] || value : null,
    };
  });

  const canEdit = interactive && Boolean(onChange);
  const scoreOf = (spoke: (typeof spokes)[number]) => spoke.target ?? spoke.value;

  const dotColor = (value: number) => {
    if (!showWeakStrong) return DOT_COLORS.normal;
    if (value < WEAK_DIMENSION_THRESHOLD) return DOT_COLORS.weak;
    return value >= STRONG_DIMENSION_THRESHOLD ? DOT_COLORS.strong : DOT_COLORS.normal;
  };

  const setScore = (dimension: string, score: number) => {
    const spoke = spokes.find((s) => s.dimension === dimension);
    if (spoke && score !== scoreOf(spoke)) onChange?.(dimension, score);
  };

  const pointerOffset = (e: PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      dx: ((e.clientX - rect.left) / rect.width) * WIDTH - CX,
      dy: ((e.clientY - rect.top) / rect.height) * HEIGHT - CY,
    };
  };

  /** How far along the spoke the pointer is, as a score. */
  const scoreAt = (e: PointerEvent, dimension: string) => {
    const { dx, dy } = pointerOffset(e);
    const angle = spokes.find((s) => s.dimension === dimension)!.angle;
    return clamp(Math.round(((dx * Math.cos(angle) + dy * Math.sin(angle)) / RADIUS) * WHEEL_MAX_VALUE));
  };

  /** Near the hub the spokes overlap, so the nearest one counts, not the one drawn last. */
  const spokeAt = (e: PointerEvent) => {
    const { dx, dy } = pointerOffset(e);
    return spokes[Math.round((Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 2) / step) % spokes.length].dimension;
  };

  const startDrag = (e: PointerEvent, on: "spoke" | "dot") => {
    if (e.button !== 0) return;
    const dimension = spokeAt(e);
    // A finger on a spoke may be about to scroll the page. It only counts once it lifts.
    const isTap = on === "spoke" && e.pointerType === "touch";
    drag.current = { dimension, isTap };
    setActiveDimension(dimension);
    if (isTap) return;
    svgRef.current?.setPointerCapture(e.pointerId);
    if (on === "spoke") setScore(dimension, scoreAt(e, dimension));
  };

  const moveDrag = (e: PointerEvent) => {
    if (drag.current && !drag.current.isTap) setScore(drag.current.dimension, scoreAt(e, drag.current.dimension));
  };

  const endDrag = () => {
    drag.current = null;
    setActiveDimension(null);
  };

  const finishDrag = (e: PointerEvent) => {
    if (drag.current) setScore(drag.current.dimension, scoreAt(e, drag.current.dimension));
    endDrag();
  };

  const handleKeyDown = (e: KeyboardEvent, spoke: (typeof spokes)[number]) => {
    const score = scoreOf(spoke);
    const next = {
      ArrowUp: score + 1,
      ArrowRight: score + 1,
      ArrowDown: score - 1,
      ArrowLeft: score - 1,
      Home: WHEEL_MIN_VALUE,
      End: WHEEL_MAX_VALUE,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setScore(spoke.dimension, clamp(next));
  };

  const hover = (dimension: string) => ({
    onPointerEnter: () => !drag.current && setActiveDimension(dimension),
    onPointerLeave: () => !drag.current && setActiveDimension(null),
  });

  const isMarked = (dimension: string) => highlightedArea === dimension || activeDimension === dimension;

  return (
    <div className="@container mx-auto w-full max-w-lg select-none">
      {targetValues && (
        <p aria-hidden className="diri-caption mb-4 flex justify-center gap-6 font-medium">
          <span className="flex items-center gap-2 text-status-waiting-ink"><span className="size-3 rounded-full bg-status-waiting" />Now</span>
          <span className="flex items-center gap-2 text-link"><span className="size-3 rounded-full bg-primary" />Target</span>
        </p>
      )}
      <div className="relative" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="size-full overflow-visible"
          aria-hidden={canEdit ? undefined : true}
          onPointerMove={canEdit ? moveDrag : undefined}
          onPointerUp={canEdit ? finishDrag : undefined}
          onPointerCancel={canEdit ? endDrag : undefined}
        >
          {[2, 4, 6, 8, WHEEL_MAX_VALUE].map((level) => (
            <circle
              key={level}
              cx={CX}
              cy={CY}
              r={(level / WHEEL_MAX_VALUE) * RADIUS}
              vectorEffect="non-scaling-stroke"
              className={cn("fill-none", level === WHEEL_MAX_VALUE ? "stroke-border-strong" : "stroke-border")}
            />
          ))}

          {spokes.map(({ dimension, angle }) => {
            const end = onSpoke(angle, RADIUS);
            const line = { x1: CX, y1: CY, x2: end.x, y2: end.y };
            return (
              <g key={dimension}>
                <line
                  {...line}
                  vectorEffect="non-scaling-stroke"
                  className={cn("transition-colors duration-140", isMarked(dimension) ? "stroke-ink-muted" : "stroke-border")}
                />
                {canEdit && (
                  <line
                    {...line}
                    stroke="transparent"
                    strokeWidth={36}
                    className="cursor-pointer touch-pan-y"
                    onPointerDown={(e) => startDrag(e, "spoke")}
                    {...hover(dimension)}
                  />
                )}
              </g>
            );
          })}

          <polygon
            points={outline(spokes, spokes.map((s) => s.value))}
            vectorEffect="non-scaling-stroke"
            strokeWidth={2}
            strokeLinejoin="round"
            className={cn("pointer-events-none", targetValues ? "fill-status-waiting/24 stroke-status-waiting" : "fill-primary/16 stroke-primary")}
          />
          {targetValues && (
            <polygon
              points={outline(spokes, spokes.map(scoreOf))}
              vectorEffect="non-scaling-stroke"
              strokeWidth={2}
              strokeLinejoin="round"
              className="pointer-events-none fill-primary/12 stroke-primary"
            />
          )}

          {spokes.map((spoke) => {
            const { dimension, label, angle, value } = spoke;
            const score = scoreOf(spoke);
            const { x, y } = onSpoke(angle, (score / WHEEL_MAX_VALUE) * RADIUS);
            const dot = <circle cx={x} cy={y} r={isMarked(dimension) ? 7 : canEdit ? 5 : 4} className={dotColor(value)} />;
            if (!canEdit) return <g key={dimension}>{dot}</g>;
            return (
              <g
                key={dimension}
                role="slider"
                tabIndex={0}
                aria-label={spoke.target === null ? label : `${label}, target`}
                aria-valuemin={WHEEL_MIN_VALUE}
                aria-valuemax={WHEEL_MAX_VALUE}
                aria-valuenow={score}
                onKeyDown={(e) => handleKeyDown(e, spoke)}
                onPointerDown={(e) => startDrag(e, "dot")}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActiveDimension(dimension)}
                onBlur={() => setActiveDimension(null)}
                {...hover(dimension)}
                className="group cursor-grab touch-none outline-none active:cursor-grabbing"
              >
                <circle cx={x} cy={y} r={24} fill="transparent" />
                <circle
                  cx={x}
                  cy={y}
                  r={11}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  className="fill-none stroke-focus opacity-0 group-focus-visible:opacity-100"
                />
                {dot}
              </g>
            );
          })}
        </svg>

        <ul aria-hidden={canEdit || undefined} className="diri-micro pointer-events-none text-ink-secondary @md:diri-caption">
          {spokes.map(({ dimension, label, angle, value, target }) => {
            const { side, style } = labelPlace(angle);
            return (
              <li
                key={dimension}
                style={style}
                className={cn(
                  "absolute transition-colors duration-140",
                  side === "middle" && "text-center",
                  side === "left" && "text-right",
                  isMarked(dimension) && "text-ink"
                )}
              >
                {label}{" "}
                <span className={cn("whitespace-nowrap font-semibold tabular-nums", side !== "middle" && "block")}>
                  {target === null ? <span className="text-ink">{value}</span> : (
                    <>
                      <span className="sr-only">now </span>
                      <span className="text-status-waiting-ink">{value}</span>{" "}
                      <span className="sr-only">, target </span>
                      <span className="ml-1 text-link">{target}</span>
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

    </div>
  );
}
