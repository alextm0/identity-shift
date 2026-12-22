/** Colours for Recharts. The browser resolves the variables, so a chart follows the theme without rendering again. */
export const CHART_THEME = {
  kept: "var(--status-active)",
  target: "var(--ink-muted)",
  value: "var(--ink)",
  label: "var(--ink-secondary)",
  labelMuted: "var(--ink-muted)",
  axis: "var(--border-strong)",
} as const;
