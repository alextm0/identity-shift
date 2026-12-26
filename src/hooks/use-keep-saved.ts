"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** The first save comes soon. While someone keeps writing, the next ones stay under the limit of 20 a minute. */
const FIRST_SAVE_MS = 2000;
const NEXT_SAVE_MS = 5000;

interface Draft<T> {
  isDirty: boolean;
  getChanges: () => Partial<T>;
  markSaving: (saving: boolean) => void;
  markAsSaved: (sent?: Partial<T>) => void;
}

interface UseKeepSavedOptions<T> {
  /** The draft as it is now, or null while it is not the one on this page. */
  getDraft: () => Draft<T> | null;
  send: (changes: Partial<T>) => Promise<{ success: boolean }>;
  isDirty: boolean;
  isSaving: boolean;
  paused?: boolean;
}

/**
 * Saves a draft while someone writes, when the app goes to the background, and when they leave the page.
 * What was written during a save, or could not be saved, stays unsaved and is tried again.
 * `getDraft` and `send` have to stay the same between renders.
 */
export function useKeepSaved<T>({ getDraft, send, isDirty, isSaving, paused = false }: UseKeepSavedOptions<T>) {
  const [failed, setFailed] = useState(false);
  const notBefore = useRef(0);

  const sendDraft = useCallback(async (): Promise<boolean> => {
    const draft = getDraft();
    if (!draft?.isDirty) return true;

    const changes = draft.getChanges();
    if (Object.keys(changes).length === 0) {
      // Also after a failed save: what was written has been taken back, so nothing is missing
      draft.markAsSaved(changes);
      setFailed(false);
      return true;
    }

    notBefore.current = Date.now() + NEXT_SAVE_MS;
    draft.markSaving(true);
    try {
      const result = await send(changes);
      if (!result.success) throw new Error("The server did not save the changes");
      // Another draft may be open by now
      getDraft()?.markAsSaved(changes);
      setFailed(false);
      return true;
    } catch (error) {
      console.error("Failed to save:", error);
      getDraft()?.markSaving(false);
      setFailed(true);
      return false;
    }
  }, [getDraft, send]);

  // One at a time, or an older text could arrive last
  const running = useRef<Promise<boolean> | null>(null);
  const save = useCallback((): Promise<boolean> => {
    const next = running.current ? running.current.then(sendDraft) : sendDraft();
    running.current = next;
    void next.then(() => {
      if (running.current === next) running.current = null;
    });
    return next;
  }, [sendDraft]);

  useEffect(() => {
    if (!isDirty || isSaving || paused) return;
    const timer = setTimeout(() => void save(), Math.max(FIRST_SAVE_MS, notBefore.current - Date.now()));
    return () => clearTimeout(timer);
  }, [isDirty, isSaving, paused, save]);

  useEffect(() => {
    // A phone can close an app in the background without telling it
    const onHide = () => {
      if (document.visibilityState === "hidden") void save();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void save();
    };
  }, [save]);

  return { save, failed };
}
