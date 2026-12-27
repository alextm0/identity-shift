const HOUR = 60 * 60 * 1000;

/**
 * The Sunday a review belongs to, YYYY-MM-DD. Reviews are saved as that Sunday at 10:00 UTC. Older ones hold
 * the last minute of Sunday on the person's own clock, which may already be Monday in UTC.
 */
export const reviewWeek = (weekEndDate: Date | string) => new Date(new Date(weekEndDate).getTime() - 9 * HOUR).toISOString().slice(0, 10);
