/** The groups offered as they are, in the order of a day. A person's own names follow them. */
export const PROMISE_GROUPS = ["Morning", "Work", "Evening"] as const;

export interface Group<T> {
  /** Null when nothing has a group, so no heading is needed. */
  name: string | null;
  items: T[];
}

/** Items by their group: the offered ones first, then own names as they appear, then everything without one. */
export function byGroup<T extends { group?: string | null }>(items: T[]): Group<T>[] {
  // "Anytime" is what no group is called, so a group of that name is the same thing
  const nameOf = (item: T) => {
    const name = item.group?.trim() || "";
    return name.toLowerCase() === "anytime" ? "" : name;
  };
  if (!items.some(nameOf)) return items.length ? [{ name: null, items }] : [];
  const rank = (name: string) => {
    if (!name) return PROMISE_GROUPS.length + 1;
    const known = (PROMISE_GROUPS as readonly string[]).indexOf(name);
    return known < 0 ? PROMISE_GROUPS.length : known;
  };
  // In the order of the list they came in, which must not move a group when a card sinks in it
  const names = [...new Set(items.map(nameOf))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  return names.map((name) => ({ name: name || "Anytime", items: items.filter((item) => nameOf(item) === name) }));
}
