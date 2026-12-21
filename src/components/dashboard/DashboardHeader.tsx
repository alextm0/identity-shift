import { format, getISOWeek } from 'date-fns';
import { Calendar } from 'lucide-react';
import { appNow } from '@/lib/date-utils';

interface DashboardHeaderProps {
  sprintName: string;
  timeZone: string;
}

export function DashboardHeader({ sprintName, timeZone }: DashboardHeaderProps) {
  const currentDate = appNow(timeZone);
  const weekNumber = getISOWeek(currentDate);

  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-white/5">
      <div>
        <h1 className="text-5xl md:text-6xl font-black uppercase tracking-tighter mb-4 text-white/90">
          Identity <span className="text-white/10 font-thin ml-1">{" // "}</span> <span className="text-action-emerald">Shift</span>
        </h1>
        <p className="flex items-center gap-2 text-sm text-white/70">
          <Calendar className="h-4 w-4 shrink-0" />
          {format(currentDate, "EEEE, MMMM d")} · Week {weekNumber}
        </p>
        <p className="mt-2 text-base font-semibold text-action-emerald">{sprintName}</p>
      </div>
    </div>
  );
}

