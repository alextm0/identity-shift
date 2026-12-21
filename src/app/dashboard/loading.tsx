/** Loading state for the dashboard pages: one column, like the screens themselves. */
export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-8 animate-pulse" aria-label="Loading">
      <div className="h-12 w-72 rounded-lg bg-white/5" />
      <div className="h-32 rounded-[14px] bg-white/5" />
      <div className="h-32 rounded-[14px] bg-white/5" />
      <div className="h-48 rounded-[14px] bg-white/5" />
    </div>
  );
}
