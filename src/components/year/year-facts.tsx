import { CalendarCheck, FlaskConical } from "lucide-react";
import type { HeroFact } from "@/components/days/kept-hero";
import type { YearRecord } from "@/use-cases/year";

/** The smaller numbers of a year. */
export const yearFacts = ({ daysLogged, total }: YearRecord): HeroFact[] => [
  { label: "Days logged", icon: <CalendarCheck className="size-5" strokeWidth={1.75} aria-hidden />, value: daysLogged },
  { label: "Experiments", icon: <FlaskConical className="size-5" strokeWidth={1.75} aria-hidden />, value: total.experiments.length },
];
