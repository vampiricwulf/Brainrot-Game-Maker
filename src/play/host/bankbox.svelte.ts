// 🏦 The Bank's box on the tools row (Bank.svelte, opened by the 🏦 chip in ToolLauncher; docs/TOKEN-BANK-SPEC.md Part C;
// not bank.svelte.ts, which a case-blind disk would take for Bank.svelte):
// whether it's open, and the question it asks in its own line (a one-of-a-kind token's move, a token menu's how many),
// shared so that Shift+B (Play) opens or closes it, and 👥 Players opening closes it. Never saved: this window's only.

import type { TokenAskReq } from '../rpg/hostops';

export const bank = $state<{ open: boolean; ask: TokenAskReq | null }>({ open: false, ask: null });

/** Shift+B: open the Bank, or close it when it's open. */
export function toggleBank(): void {
  bank.open = !bank.open;
  if (!bank.open) bank.ask = null;
}

/** Close the Bank (its question with it, as its Cancel). */
export function closeBank(): void {
  bank.open = false;
  bank.ask = null;
}
