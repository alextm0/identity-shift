"use client";

import { setLearnedAction } from "@/actions/sprints";
import { EditableLine } from "./editable-line";

/** The one sentence a finished experiment leaves. */
export function Learned({ sprintId, initial }: { sprintId: string; initial: string }) {
  return (
    <EditableLine
      initial={initial}
      empty="What did it teach you about yourself?"
      label="What did you learn?"
      what="what you learned"
      placeholder="I train better before work"
      maxLength={280}
      save={(note) => setLearnedAction({ sprintId, note })}
    />
  );
}
