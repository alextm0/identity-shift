import type { Metadata } from 'next';
import { LandingPage } from '@/components/landing/landing-page';

export const metadata: Metadata = {
  title: 'Identity Shifter: see what you actually did',
  description: 'Pick one small thing, do it for a few weeks, and mark each day kept or not kept. It takes two minutes a day.',
};

export default function HomePage() {
  return <LandingPage />;
}
