/** The hours from which the person can choose to close their day. */
export const FINISH_HOURS = [15, 16, 17, 18, 19, 20, 21, 22, 23] as const;

/**
 * Whether it is time to finish the day. `personNow` is already moved back by the hour at which the day starts, so
 * the hours after midnight, up to that one, still count as this evening.
 */
export const isEvening = (personNow: Date, dayStartsAt: number, from: number) => personNow.getHours() + dayStartsAt >= from;
