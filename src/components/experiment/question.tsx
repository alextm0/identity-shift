"use client";

import { setQuestionAction } from "@/actions/sprints";
import { EditableLine } from "./editable-line";

/** What the experiment is meant to find out. */
export function Question({ sprintId, initial }: { sprintId: string; initial: string }) {
  return (
    <EditableLine
      initial={initial}
      empty="No question yet. What do you want to find out?"
      label="What do you want to find out?"
      what="the question"
      placeholder="Do I sleep better when I read at night?"
      maxLength={200}
      save={(question) => setQuestionAction({ sprintId, question })}
    />
  );
}
