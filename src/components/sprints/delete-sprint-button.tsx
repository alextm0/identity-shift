"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteSprintAction } from "@/actions/sprints";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface DeleteSprintButtonProps {
  sprintId: string;
  sprintName: string;
  /** Ending it is no longer an alternative. */
  ended?: boolean;
}

export function DeleteSprintButton({ sprintId, sprintName, ended = false }: DeleteSprintButtonProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    try {
      await deleteSprintAction(sprintId);
      toast.success("Experiment deleted");
      setShowConfirm(false);
      // Its page is gone with it
      router.push("/dashboard/sprint");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete it");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <Button
        variant="outline"
        aria-label={`Delete “${sprintName}”`}
        onClick={() => setShowConfirm(true)}
        disabled={isDeleting}
      >
        <Trash2 className="size-4 text-status-danger-ink" strokeWidth={1.75} aria-hidden /> Delete
      </Button>

      <ConfirmDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title="Delete this experiment?"
        description={`“${sprintName}”, its promises, what you kept and your comments on them are removed for good.${ended ? "" : " To keep the record, end the experiment instead."}`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleDelete}
        variant="destructive"
        isLoading={isDeleting}
      />
    </>
  );
}
