import Link from 'next/link';
import { Button } from '@/components/ui/button';

interface NotStartedCardProps {
  name: string;
  startDate: Date;
}

/** Shown while the first day is still ahead, for example after midnight when the person's day starts at 04:00. */
export function NotStartedCard({ name, startDate }: NotStartedCardProps) {
  const day = new Date(startDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
  return (
    <section className="diri-surface-2 rounded-2xl p-5">
      <h2 className="diri-title wrap-anywhere text-ink">“{name}” starts on {day}</h2>
      <p className="diri-body mt-0.5 mb-4 text-ink-secondary">There is nothing to log before then.</p>
      <Button asChild size="lg" variant="outline" className="w-full sm:w-auto sm:self-start">
        <Link href="/dashboard/sprint">See the experiment</Link>
      </Button>
    </section>
  );
}
