/** The one place for the app's principles, so every page says the same thing. */
export const MANIFESTO_TITLE = "Do less. Record it. Learn from it.";

export const PRINCIPLES = [
  { title: "Everything is a tiny experiment", text: "“I will do X for Y weeks.” Choose an action you control, not an outcome." },
  { title: "Kept or not kept", text: "You can argue with a score, but not with the record." },
  { title: "A miss is data", text: "Ask what got in the way, then carry on." },
  { title: "Proof over plans", text: "Write down what you did and what you noticed." },
  { title: "Few at a time", text: "Three promises at most. Long lists fail." },
  { title: "One change a week", text: "A bad week never needs a whole new plan." },
] as const;

export const RHYTHM = [
  { when: "Today, 2 minutes", what: "Mark what you kept. Add one line of proof and one thing you noticed." },
  { when: "Sunday, 10 minutes", what: "Look at the week and pick one change." },
  { when: "Month end", what: "Compare how it felt with what the record shows." },
  { when: "When it ends", what: "Decide: persist, pause or pivot." },
  { when: "Any time", what: "Export your record and ask an AI what patterns it sees." },
] as const;
