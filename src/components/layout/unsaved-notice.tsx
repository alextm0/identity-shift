import { Button } from "@/components/ui/button";

/** Says that the last changes are not saved, and offers to try again. */
export function UnsavedNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4">
      <p className="diri-body text-status-danger-ink">Your last changes aren’t saved.</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
