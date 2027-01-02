'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import type { UserSettings } from '@/lib/user-settings';

type Look = UserSettings['look'];

/** Pages nobody signed in to, and parts drawn on their own, keep the classic drawing. */
const LookContext = createContext<{ look: Look; setLook: (look: Look) => void }>({ look: 'classic', setLook: () => {} });

export const useLook = () => useContext(LookContext).look;
export const useSetLook = () => useContext(LookContext).setLook;
/** Every kind of data with its own drawing, and its numbers beside it. */
export const useWidgets = () => useLook() !== 'classic';

/**
 * Which of the looks the person chose. The mark is what the style sheet looks for, through `:has`,
 * so dialogs and sheets, which are drawn outside the page, follow too.
 */
export function LookProvider({ initial, children }: { initial: Look; children: ReactNode }) {
  const [look, setLook] = useState(initial);
  return (
    <LookContext value={{ look, setLook }}>
      <span data-look={look} hidden />
      {children}
    </LookContext>
  );
}
