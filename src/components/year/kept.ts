/** The more was kept, the stronger the green. The same steps as the month calendar. */
export function keptShade(ratio: number) {
  if (ratio >= 0.7) return "bg-status-active/90";
  if (ratio >= 0.5) return "bg-status-active/55";
  return "bg-status-active/25";
}
