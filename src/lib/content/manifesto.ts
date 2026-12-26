/** The one place for the app's principles, so every page says the same thing. */
export const MANIFESTO_TITLE = "Do less. Record it. Learn from it.";

/** `id` picks the drawing in components/principles/principle-art.tsx. */
export const PRINCIPLES = [
  { id: "experiment", title: "Everything is a tiny experiment", text: "“I will do X for Y weeks.” Pick what you do, not what you get." },
  { id: "record", title: "Kept or not kept", text: "You can argue with a score. You can’t argue with the record." },
  { id: "miss", title: "A miss is data", text: "Ask what got in the way. Then carry on." },
  { id: "proof", title: "Proof over plans", text: "Write down what you did and what you noticed." },
  { id: "few", title: "Few at a time", text: "Three promises at most. Long lists fail." },
  { id: "change", title: "One change a week", text: "A bad week never needs a whole new plan." },
] as const;
export type Principle = (typeof PRINCIPLES)[number];

export const RHYTHM = [
  { when: "Today, 2 minutes", what: "Mark what you kept. Add one line of proof and one thing you noticed." },
  { when: "Sunday, 10 minutes", what: "Look at the week and pick one change." },
  { when: "Month end", what: "Compare how it felt with what the record shows." },
  { when: "When it ends", what: "Decide: persist, pause or pivot." },
  { when: "Any time", what: "Export your record and ask an AI what patterns it sees." },
] as const;
