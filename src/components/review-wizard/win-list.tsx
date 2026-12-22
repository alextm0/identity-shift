export function WinList({ wins }: { wins: string[] }) {
    return (
        <ul className="diri-surface-2 divide-y divide-border rounded-2xl">
            {wins.map((win, i) => (
                <li key={i} className="diri-body whitespace-pre-wrap text-pretty px-4 py-3 text-ink">{win}</li>
            ))}
        </ul>
    );
}
