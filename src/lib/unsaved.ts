/** The fields that differ from what the server has. An emptied one is among them, so it is saved as empty. */
export function changedFields<T extends object>(now: T, saved: Partial<T>): Partial<T> {
    return Object.fromEntries(
        Object.entries(now).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(saved[key as keyof T]))
    ) as Partial<T>;
}
