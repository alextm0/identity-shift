import { Flame, Trophy } from "lucide-react";
import type { Period } from "@/use-cases/period";
import { EnergyBattery } from "./energy-battery";
import type { HeroFact } from "./kept-hero";

/** The smaller numbers of a week or a month. One without a record takes no place. */
export function periodFacts({ bestRun, energy, wins }: Period): HeroFact[] {
  return [
    ...(bestRun > 1 ? [{ label: "Most days in a row", icon: <Flame className="size-5" strokeWidth={1.75} aria-hidden />, value: bestRun }] : []),
    ...(energy !== null ? [{ label: "Average energy, of 5", icon: <EnergyBattery level={energy} />, value: energy.toFixed(1) }] : []),
    ...(wins.length > 0 ? [{ label: "Wins", icon: <Trophy className="size-5" strokeWidth={1.75} aria-hidden />, value: wins.length }] : []),
  ];
}
