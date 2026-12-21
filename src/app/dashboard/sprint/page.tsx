import type { Metadata } from 'next';
import { getSprintsData } from "@/queries/sprints";
import { getPlanningData } from "@/queries/planning";
import { SprintForm } from "@/components/sprints/sprint-form";
import { CloseSprintButton } from "@/components/sprints/close-sprint-button";
import { GlassPanel } from "@/components/dashboard/glass-panel";
import { Button } from "@/components/ui/button";
import { Target, ArrowLeft, BarChart3 } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { parseAnnualGoals } from "@/lib/type-helpers";
import { SprintPromise } from "@/lib/types";
import { appNow, dayKey } from "@/lib/date-utils";
import { getUserTimeZone } from "@/lib/user-time-zone";

import { DeleteSprintButton } from "@/components/sprints/delete-sprint-button";
import { SprintHistory } from "./sprint-history";

export const metadata: Metadata = {
  title: 'Experiment',
  description: 'Your running experiment and the ones before it',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SprintControlPage() {
  const { activeSprints, allSprints } = await getSprintsData();
  const { planning } = await getPlanningData();
  const today = format(appNow(await getUserTimeZone()), 'yyyy-MM-dd');
  // Combine all goal sources to ensure legacy data is available
  let annualGoals = parseAnnualGoals(planning);

  // Fallback to activeGoals/goals if annualGoals is empty (migration path)
  if (annualGoals.length === 0) {
    const legacyGoals = [
      ...(planning?.activeGoals || []),
      ...(planning?.goals || [])
    ];

    if (legacyGoals.length > 0) {
      annualGoals = legacyGoals.map(g => ({
        id: g.id,
        text: g.text,
        category: g.category,
        definitionOfDone: "Migrated goal",
        progressSignal: undefined,
        whyMatters: undefined,
        createdAt: g.createdAt || new Date(),
        updatedAt: g.updatedAt
      }));
    }
  }


  return (
    <div className="max-w-7xl mx-auto space-y-12 py-12 px-4 md:px-0">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-5xl md:text-6xl font-bold tracking-tighter text-white uppercase">
            Your <span className="text-action-emerald">experiment</span>
          </h1>
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-white/60 mt-4">
            One at a time. Three promises at most.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link href="/dashboard/sprint/metrics">
            <Button variant="outline" className="text-white/60 hover:text-white border-white/10">
              <BarChart3 className="h-4 w-4 mr-2 text-action-emerald" />
              Numbers
            </Button>
          </Link>

          <Link href="/dashboard">
            <Button variant="ghost" className="text-white/60 hover:text-white">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Home
            </Button>
          </Link>
        </div>
      </div>

      {activeSprints && activeSprints.length > 0 ? (
        <div className="space-y-8">
          {activeSprints.map((sprint) => {
            const startDate = new Date(sprint.startDate);
            const endDate = new Date(sprint.endDate);
            const isUpcoming = dayKey(startDate) > today;

            return (
              <GlassPanel key={sprint.id} className="p-6 border-white/5">
                <div className="space-y-6">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className={`h-2 w-2 rounded-full ${isUpcoming ? "bg-focus-violet animate-pulse" : "bg-action-emerald animate-pulse"}`} />
                      <div>
                        <h2 className="text-xl font-bold text-white tracking-tight uppercase">
                          {sprint.name}
                        </h2>
                        <p className="font-mono text-[11px] text-telemetry-slate uppercase tracking-widest mt-1">
                          {format(startDate, "MMM d")} — {format(endDate, "MMM d, yyyy")}
                        </p>
                      </div>
                      <span className="px-2 py-1 rounded bg-white/5 border border-white/10">
                        <p className={`text-[11px] font-mono font-bold uppercase tracking-tighter ${isUpcoming ? "text-focus-violet" : "text-white/60"}`}>
                          {isUpcoming ? "UPCOMING" : "ACTIVE"}
                        </p>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <SprintForm activeSprint={sprint} sprintToEdit={sprint} annualGoals={annualGoals} />
                      <CloseSprintButton sprintId={sprint.id} />
                      <DeleteSprintButton sprintId={sprint.id} sprintName={sprint.name} />
                    </div>
                  </div>

                  {/* ... goals section ... */}
                  <div className="pt-6 border-t border-white/5">
                    <h3 className="text-[11px] font-mono uppercase tracking-widest text-white/60 mb-4">
                      What you promised
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {sprint.goals?.map((goal) => (
                        <div key={goal.id} className="p-5 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors">
                          <div className="flex items-start gap-2 mb-4">
                            <div className="h-2 w-2 rounded-full bg-focus-violet mt-1.5 shrink-0" />
                            <p className="text-sm font-bold text-white uppercase tracking-tight leading-tight">{goal.goalText}</p>
                          </div>

                          <div className="space-y-3">
                            {goal.promises?.map((promise: SprintPromise) => (
                              <div key={promise.id} className="pl-4 border-l border-white/10">
                                <p className="text-xs text-telemetry-slate leading-relaxed">
                                  {promise.text}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[11px] font-mono uppercase tracking-tighter px-1.5 py-0.5 rounded bg-white/[0.03] text-white/60">
                                    {promise.type}
                                  </span>
                                  {promise.type === 'weekly' && promise.weeklyTarget && (
                                    <span className="text-[11px] font-mono text-action-emerald uppercase tracking-tighter">
                                      Target: {promise.weeklyTarget}x
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </GlassPanel>
            );
          })}
        </div>
      ) : (
        <GlassPanel className="p-12 border-dashed border-white/10 text-center">
          <div className="space-y-6 max-w-2xl mx-auto">
            <Target className="h-16 w-16 text-white/60 mx-auto" />
            <div>
              <h2 className="text-2xl font-bold text-white uppercase tracking-tight mb-2">
                Nothing is running
              </h2>
              <p className="text-sm text-telemetry-slate mb-8">
                Pick one small thing to try, for a set number of weeks.
              </p>
              <div className="flex flex-col items-center gap-4">
                <Button asChild className="h-12 bg-action-emerald normal-case text-[#09090b] hover:bg-action-emerald/90">
                  <Link href="/dashboard/start">Start an experiment</Link>
                </Button>
                {annualGoals.length > 0 && <SprintForm annualGoals={annualGoals} />}
              </div>
            </div>
          </div>
        </GlassPanel>
      )}

      {/* Sprint History / Archive */}
      <div className="pt-12 border-t border-white/5">
        <SprintHistory sprints={allSprints} />
      </div>
    </div>
  );
}


