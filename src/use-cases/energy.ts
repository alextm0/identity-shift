/** Average over the days where an energy level was chosen, or null when none was. */
export function averageEnergy(logs: { energy: number | null }[]): number | null {
  const chosen = logs.flatMap((l) => (l.energy == null ? [] : [l.energy]));
  return chosen.length > 0 ? chosen.reduce((a, b) => a + b, 0) / chosen.length : null;
}
