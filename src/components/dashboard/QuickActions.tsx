import Link from "next/link";
import { BarChart3, Calendar, Sparkles, TrendingUp } from "lucide-react";
import { getCurrentReviewAndPlanningYears } from "@/lib/date-utils";

interface QuickActionsProps {
  completedYearlyReview: { year: number } | null;
  hasCompletedPlanning: boolean;
}

const LINKS = [
  { href: "/dashboard/weekly", label: "Week", icon: TrendingUp, tone: "bg-focus-violet/10 text-focus-violet" },
  { href: "/dashboard/monthly", label: "Month", icon: Calendar, tone: "bg-motion-amber/10 text-motion-amber" },
  { href: "/dashboard/sprint/metrics", label: "Numbers", icon: BarChart3, tone: "bg-action-emerald/10 text-action-emerald" },
  { href: "/dashboard/export", label: "Ask an AI", icon: Sparkles, tone: "bg-white/10 text-white" },
];

export function QuickActions({ completedYearlyReview, hasCompletedPlanning }: QuickActionsProps) {
  const { planningYear } = getCurrentReviewAndPlanningYears();
  const quietLink = "inline-flex min-h-11 items-center text-sm text-white/70 underline underline-offset-4 hover:text-white";

  return (
    <div className="space-y-4">
      <h3 className="body-sm font-bold text-white">Look back</h3>

      <div className="grid grid-cols-2 gap-4">
        {LINKS.map(({ href, label, icon: Icon, tone }) => (
          <Link
            key={href}
            href={href}
            className="flex h-16 items-center gap-3 rounded-2xl border border-white/10 px-4 text-sm font-semibold text-white/80 transition-colors hover:bg-white/5 hover:text-white"
          >
            <span className={`rounded-xl p-2 ${tone}`}>
              <Icon className="h-4 w-4" />
            </span>
            {label}
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap gap-x-6">
        <Link href={completedYearlyReview ? `/review/${completedYearlyReview.year}` : "/review"} className={quietLink}>
          {completedYearlyReview ? `${completedYearlyReview.year} review` : "Yearly review"}
        </Link>
        <Link href={hasCompletedPlanning ? "/dashboard/planning/view" : "/dashboard/planning"} className={quietLink}>
          {planningYear} plan
        </Link>
      </div>
    </div>
  );
}
