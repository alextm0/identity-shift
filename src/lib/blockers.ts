/** What can get in the way of a day. Kept apart from the validators, so Today does not have to load those. */
export enum BlockerTag {
    ENERGY = 'energy',
    TIME = 'time',
    EXTERNAL = 'external',
    MOTIVATION = 'motivation',
    NONE = 'none',
}

/** The ones to choose from, in their order on screen. */
export const BLOCKERS = [
    { value: BlockerTag.ENERGY, label: 'Energy' },
    { value: BlockerTag.TIME, label: 'Time' },
    { value: BlockerTag.MOTIVATION, label: 'Motivation' },
    { value: BlockerTag.EXTERNAL, label: 'External' },
] as const;
