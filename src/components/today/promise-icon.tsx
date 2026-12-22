import {
  Activity, AlarmClock, Apple, Bed, Bike, BookOpen, Brain, Briefcase, Code, Coffee, Dumbbell, Footprints, GlassWater,
  GraduationCap, Heart, House, Languages, Leaf, MessageCircle, Moon, Music, Palette, Pencil, PiggyBank, Pill, Salad,
  Smartphone, Sun, Target, Timer, Trophy, Users, type LucideIcon,
} from 'lucide-react';
import type { PromiseIconName } from '@/lib/promise-look';

const ICONS: Record<PromiseIconName, { icon: LucideIcon; label: string }> = {
  target: { icon: Target, label: 'Target' },
  pen: { icon: Pencil, label: 'Pen' },
  book: { icon: BookOpen, label: 'Book' },
  dumbbell: { icon: Dumbbell, label: 'Dumbbell' },
  run: { icon: Activity, label: 'Pulse' },
  bike: { icon: Bike, label: 'Bike' },
  walk: { icon: Footprints, label: 'Footsteps' },
  heart: { icon: Heart, label: 'Heart' },
  moon: { icon: Moon, label: 'Moon' },
  sun: { icon: Sun, label: 'Sun' },
  bed: { icon: Bed, label: 'Bed' },
  alarm: { icon: AlarmClock, label: 'Alarm clock' },
  phone: { icon: Smartphone, label: 'Phone' },
  water: { icon: GlassWater, label: 'Water' },
  coffee: { icon: Coffee, label: 'Coffee' },
  apple: { icon: Apple, label: 'Apple' },
  salad: { icon: Salad, label: 'Salad' },
  pill: { icon: Pill, label: 'Pill' },
  brain: { icon: Brain, label: 'Brain' },
  study: { icon: GraduationCap, label: 'Study' },
  code: { icon: Code, label: 'Code' },
  work: { icon: Briefcase, label: 'Work' },
  timer: { icon: Timer, label: 'Timer' },
  music: { icon: Music, label: 'Music' },
  art: { icon: Palette, label: 'Art' },
  language: { icon: Languages, label: 'Languages' },
  money: { icon: PiggyBank, label: 'Savings' },
  home: { icon: House, label: 'Home' },
  people: { icon: Users, label: 'People' },
  chat: { icon: MessageCircle, label: 'Message' },
  leaf: { icon: Leaf, label: 'Leaf' },
  trophy: { icon: Trophy, label: 'Trophy' },
};

export const iconLabel = (name: PromiseIconName) => ICONS[name].label;

export function PromiseIcon({ name, className }: { name: PromiseIconName; className?: string }) {
  const { icon: Icon } = ICONS[name];
  return <Icon className={className} strokeWidth={2} aria-hidden />;
}
