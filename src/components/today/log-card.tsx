import Link from 'next/link';
import { Button } from '@/components/ui/button';

/** One tap on a promise already makes it a logged day. The words are still worth adding. */
function wording(logged: boolean, written: boolean) {
  if (!logged) return { title: 'Today is not logged yet', text: 'Kept or not kept, proof, one thing you noticed.', button: 'Log today' };
  if (!written) return { title: 'Add a line about today', text: 'What is the proof, and what did you notice?', button: 'Write it' };
  return { title: 'Today is logged', text: 'You can still change it.', button: 'Edit today' };
}

export function LogCard({ logged, written }: { logged: boolean; written: boolean }) {
  const { title, text, button } = wording(logged, written);
  return (
    <section className="diri-surface-2 flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="diri-title text-ink">{title}</h2>
        <p className="diri-body mt-0.5 text-ink-secondary">{text}</p>
      </div>
      <Button asChild size="lg" variant={written ? 'outline' : 'default'}>
        <Link href="/dashboard/daily">{button}</Link>
      </Button>
    </section>
  );
}
