import type { SprintPromise } from "@/lib/types";
import { PromiseType, type CreatePromiseData } from "@/lib/validators";
import { isAvoid } from "./commitments";

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** A saved promise as the form edits it. Old rows may lack weekdays or a number, which mean every day and three times. */
export function toPromiseDraft(promise: SprintPromise): CreatePromiseData {
  const weekly = promise.type === "weekly";
  return {
    id: promise.id,
    seriesId: promise.seriesId ?? null,
    text: promise.text,
    kind: isAvoid(promise) ? "avoid" : "do",
    cue: promise.cue ?? "",
    target: promise.target ?? null,
    unit: promise.unit ?? "",
    groupName: promise.groupName ?? "",
    color: (promise.color ?? null) as CreatePromiseData["color"],
    icon: (promise.icon ?? null) as CreatePromiseData["icon"],
    view: (promise.view ?? null) as CreatePromiseData["view"],
    type: weekly ? PromiseType.WEEKLY : PromiseType.DAILY,
    scheduleDays: weekly ? undefined : promise.scheduleDays?.length ? promise.scheduleDays : EVERY_DAY,
    weeklyTarget: weekly ? promise.weeklyTarget ?? 3 : undefined,
  };
}
