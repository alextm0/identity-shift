"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SPRING_SHEET } from "@/lib/motion/springs";
import { cn } from "@/lib/utils";

export interface Entry {
  id: string;
  text: string;
}

interface EntryListProps<T extends Entry> {
  /** What gets written, for people who can't see the page: "Win". */
  noun: string;
  items: T[];
  placeholder: string;
  maxLength: number;
  /** There is no field for another one once there are this many. */
  maxItems?: number;
  onAdd: (text: string) => void;
  onUpdate: (id: string, text: string) => void;
  onRemove: (id: string) => void;
  /** What stands in front of a row, and in front of the empty field. */
  mark: (item: T | null) => ReactNode;
  /** For a parent with its own Save and Cancel, which then also decides about words that were not added yet. */
  draft?: string;
  onDraft?: (text: string) => void;
}

const words = "diri-body col-start-1 row-start-1 w-full py-[11px] max-md:text-[17px] max-md:leading-[22px]";

/** Grows with its text: the hidden copy gives it its height. */
function GrowingText({ value, ref, ...props }: ComponentProps<"textarea"> & { value: string }) {
  return (
    <span className="grid min-w-0 flex-1">
      <span aria-hidden className={cn(words, "invisible whitespace-pre-wrap wrap-break-word")}>{value || props.placeholder}{"\u200b"}</span>
      <textarea {...props} ref={ref} rows={1} value={value} className={cn(words, "resize-none overflow-hidden bg-transparent text-ink outline-none placeholder:text-ink-muted")} />
    </span>
  );
}

/** Enter is done, Shift and Enter is a new line. Not while a word is being put together, as in Japanese. */
const isDone = (e: KeyboardEvent<HTMLTextAreaElement>) => e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing;

/** The app's one way to write a list: a field on top, what was written below it, newest first. */
export function EntryList<T extends Entry>({
  noun, items, placeholder, maxLength, maxItems = Infinity, onAdd, onUpdate, onRemove, mark, draft: given, onDraft,
}: EntryListProps<T>) {
  const [own, setOwn] = useState("");
  const draft = given ?? own;
  const setDraft = onDraft ?? setOwn;
  const field = useRef<HTMLTextAreaElement>(null);
  const canAdd = items.length < maxItems;

  const add = () => {
    if (!draft.trim()) return;
    onAdd(draft.trim());
    setDraft("");
    field.current?.focus();
  };

  // Words that were typed and not added are still words
  const latest = useRef(() => {});
  useLayoutEffect(() => {
    latest.current = () => {
      if (given !== undefined || !own.trim() || !canAdd) return;
      onAdd(own.trim());
      setOwn("");
    };
  });
  useLayoutEffect(() => () => latest.current(), []);
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && latest.current();
    // Before the page saves for the same reason
    document.addEventListener("visibilitychange", onHide, { capture: true });
    return () => document.removeEventListener("visibilitychange", onHide, { capture: true });
  }, []);

  return (
    <div className="space-y-3">
      {canAdd && (
        <div className="diri-field flex items-start gap-3 rounded-2xl p-2 focus-within:border-primary">
          {mark(null)}
          <GrowingText
            ref={field}
            aria-label={`New ${noun.toLowerCase()}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (!isDone(e)) return;
              e.preventDefault();
              add();
            }}
            enterKeyHint="done"
            placeholder={placeholder}
            maxLength={maxLength}
          />
          <Button
            type="button"
            size="icon"
            aria-label={`Add ${noun.toLowerCase()}`}
            disabled={!draft.trim()}
            // The keyboard stays up for the next one
            onPointerDown={(e) => e.preventDefault()}
            onClick={add}
            className="size-11 rounded-xl"
          >
            <Plus className="size-5" aria-hidden />
          </Button>
        </div>
      )}
      {items.length > 0 && (
        <ul aria-label={`${noun}s`} className="space-y-2">
          {[...items].reverse().map((item, i) => (
            <Row
              key={item.id}
              item={item}
              label={`${noun} ${items.length - i}`}
              maxLength={maxLength}
              mark={mark(item)}
              onUpdate={(next) => onUpdate(item.id, next)}
              onRemove={() => onRemove(item.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ item, label, maxLength, mark, onUpdate, onRemove }: {
  item: Entry; label: string; maxLength: number; mark: ReactNode; onUpdate: (text: string) => void; onRemove: () => void;
}) {
  return (
    <motion.li
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_SHEET}
      className="diri-surface-2 flex items-start gap-3 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-focus"
    >
      {mark}
      <GrowingText
        aria-label={label}
        value={item.text}
        onChange={(e) => onUpdate(e.target.value)}
        onKeyDown={(e) => {
          if (!isDone(e)) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
        onBlur={() => item.text.trim() === "" && onRemove()}
        enterKeyHint="done"
        maxLength={maxLength}
      />
      <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${label.toLowerCase()}`} onClick={onRemove} className="size-11 rounded-xl">
        <X className="size-4" strokeWidth={1.75} aria-hidden />
      </Button>
    </motion.li>
  );
}

/** A mark for lists that have one picture for all rows. */
export function EntryMark({ children, className }: { children: ReactNode; className?: string }) {
  return <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5", className)}>{children}</span>;
}
