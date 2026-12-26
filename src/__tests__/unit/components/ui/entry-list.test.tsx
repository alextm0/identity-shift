import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EntryList } from "@/components/ui/entry-list";

function Wins({ onAdd = () => {} }: { onAdd?: (text: string) => void }) {
  const [items, setItems] = useState<{ id: string; text: string }[]>([]);
  return (
    <EntryList
      noun="Win" items={items} placeholder="I finally" maxLength={200} mark={() => null}
      onAdd={(text) => { onAdd(text); setItems((all) => [...all, { id: String(all.length), text }]); }}
      onUpdate={(id, text) => setItems((all) => all.map((item) => (item.id === id ? { ...item, text } : item)))}
      onRemove={(id) => setItems((all) => all.filter((item) => item.id !== id))}
    />
  );
}
const field = () => screen.getByRole("textbox", { name: "New win" });
const type = (value: string) => fireEvent.change(field(), { target: { value } });

describe("a list that is written", () => {
  it("adds on Enter and empties the field, newest first", () => {
    render(<Wins />);
    for (const words of ["Moved out", "Ran 10 km"]) {
      type(words);
      fireEvent.keyDown(field(), { key: "Enter" });
    }
    expect(field()).toHaveValue("");
    expect(screen.getAllByRole("listitem").map((li) => li.querySelector("textarea")!.value)).toEqual(["Ran 10 km", "Moved out"]);
  });

  it("leaves Shift and Enter for a new line, and Enter for a word that is still put together", () => {
    const onAdd = vi.fn();
    render(<Wins onAdd={onAdd} />);
    type("First");
    expect(fireEvent.keyDown(field(), { key: "Enter", shiftKey: true })).toBe(true);
    fireEvent.keyDown(field(), { key: "Enter", isComposing: true });
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("adds nothing for blank words, and keeps typed words when it is left", () => {
    const onAdd = vi.fn();
    const { unmount } = render(<Wins onAdd={onAdd} />);
    type("   ");
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(onAdd).not.toHaveBeenCalled();
    type("Not added yet");
    unmount();
    expect(onAdd).toHaveBeenCalledExactlyOnceWith("Not added yet");
  });
});
