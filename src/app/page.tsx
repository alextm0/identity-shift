import type { Metadata } from 'next';
import { LandingPage } from '@/components/landing/landing-page';

export const metadata: Metadata = {
  title: 'Identity Shifter: see what you actually did',
  description:
    'Do less. Record it. Learn from it. Run tiny experiments, gather honest daily data in two minutes, and reassess with evidence.',
};

export default function HomePage() {
  return <LandingPage />;
}
