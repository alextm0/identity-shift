export interface Win {
  /** YYYY-MM-DD */
  key: string;
  win: string;
}

export interface WinMonth {
  /** YYYY-MM */
  key: string;
  wins: Win[];
}

/** The days that have a win, by month. The order of the days is kept. */
export function winsByMonth(days: { key: string; win?: string | null }[]): WinMonth[] {
  const months = new Map<string, Win[]>();
  for (const { key, win } of days) {
    if (!win) continue;
    const month = key.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month)!.push({ key, win });
  }
  return [...months].map(([key, wins]) => ({ key, wins }));
}
