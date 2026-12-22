"use client";

import { Bar, BarChart, LabelList, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { CHART_THEME } from "./chart-theme";

export interface KeptBar {
  /** First line under the bar */
  tick: string;
  /** Second line under the bar */
  subtick: string;
  value: number;
  /** Printed on top of the bar */
  cap: string;
  /** Spelled out, for the tooltip and for screen readers */
  title: string;
  detail: string;
}

interface KeptBarChartProps {
  bars: KeptBar[];
  /** Height of the dashed line, on the same scale as the bars */
  target: number;
  targetLabel: string;
}

const CAP_SPACE = 24;
const PLOT_HEIGHT = 136;
const AXIS_HEIGHT = 38;

interface CapProps {
  x?: number | string;
  width?: number | string;
  index?: number;
  bars: KeptBar[];
  target: number;
  top: number;
}

/** The number on a bar. It moves above the dashed line when the line would run through it. */
function Cap({ x, width, index = -1, bars, target, top }: CapProps) {
  const bar = bars[index];
  if (!bar?.cap) return null;
  const level = (value: number) => CAP_SPACE + PLOT_HEIGHT * (1 - value / top);
  const gap = level(bar.value) - level(target);
  const y = target > 0 && gap > 0 && gap < CAP_SPACE ? level(target) : level(bar.value);
  return (
    <text
      x={Number(x) + Number(width) / 2}
      y={y - 7}
      textAnchor="middle"
      className="diri-caption tabular-nums"
      style={{ fill: CHART_THEME.value }}
    >
      {bar.cap}
    </text>
  );
}

function Tick({ x, y, payload, bars }: { x?: number; y?: number; payload?: { value: number }; bars: KeptBar[] }) {
  const bar = bars[payload?.value ?? -1];
  if (!bar) return null;
  return (
    <text x={x} y={y} textAnchor="middle" className="tabular-nums">
      <tspan x={x} dy={12} className="diri-caption" style={{ fill: CHART_THEME.label }}>{bar.tick}</tspan>
      <tspan x={x} dy={17} className="diri-micro" style={{ fill: CHART_THEME.labelMuted }}>{bar.subtick}</tspan>
    </text>
  );
}

function BarTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: KeptBar }[] }) {
  const bar = payload?.[0]?.payload;
  if (!active || !bar) return null;
  return (
    <div className="diri-surface-3 diri-shadow-2 rounded-lg px-3 py-2 whitespace-nowrap">
      <p className="diri-caption text-ink">{bar.title}</p>
      <p className="diri-caption tabular-nums text-ink-secondary">{bar.detail}</p>
    </div>
  );
}

/** Promises kept per day or per week, with a dashed line where every promise is kept. */
export function KeptBarChart({ bars, target, targetLabel }: KeptBarChartProps) {
  const data = bars.map((bar, index) => ({ ...bar, index }));
  const top = Math.max(target, ...bars.map((b) => b.value)) || 1;

  return (
    <figure className="space-y-2">
      <div aria-hidden>
        <BarChart
          responsive
          accessibilityLayer={false}
          data={data}
          margin={{ top: CAP_SPACE, right: 0, bottom: 0, left: 0 }}
          style={{ width: "100%", height: CAP_SPACE + PLOT_HEIGHT + AXIS_HEIGHT }}
        >
          <XAxis
            dataKey="index"
            interval={0}
            height={AXIS_HEIGHT}
            tickLine={false}
            axisLine={{ stroke: CHART_THEME.axis }}
            tick={<Tick bars={bars} />}
          />
          <YAxis hide domain={[0, top]} />
          <Tooltip
            content={<BarTooltip />}
            cursor={false}
            isAnimationActive={false}
          />
          <Bar
            dataKey="value"
            fill={CHART_THEME.kept}
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            activeBar={false}
            isAnimationActive={false}
          >
            <LabelList dataKey="cap" content={<Cap bars={bars} target={target} top={top} />} />
          </Bar>
          {target > 0 && (
            <ReferenceLine y={target} stroke={CHART_THEME.target} strokeWidth={1.5} strokeDasharray="6 4" />
          )}
        </BarChart>
      </div>
      <ul className="sr-only">
        {bars.map((bar) => <li key={bar.title}>{bar.title}: {bar.detail}</li>)}
      </ul>
      {target > 0 && (
        <figcaption className="diri-caption flex items-center gap-2 text-ink-secondary">
          <span aria-hidden className="w-5 shrink-0 border-t-[1.5px] border-dashed border-ink-muted" />
          {targetLabel}
        </figcaption>
      )}
    </figure>
  );
}
