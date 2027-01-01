interface TermListProps {
    items: { term: string; text: string }[];
}

/** Short names on the left, one sentence each on the right. */
export function TermList({ items }: TermListProps) {
    return (
        <dl className="divide-y divide-border">
            {items.map((item) => (
                <div key={item.term} className="py-3.5 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-6">
                    <dt className="diri-body font-medium text-ink">{item.term}</dt>
                    <dd className="diri-body text-ink-secondary">{item.text}</dd>
                </div>
            ))}
        </dl>
    );
}
