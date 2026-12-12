// 🏦 The Bank's box on the tools row (Bank.svelte, opened by the 🏦 chip in ToolLauncher; docs/TOKEN-BANK-SPEC.md Part C;
// not bank.svelte.ts, which a case-blind disk would take for Bank.svelte):
// whether it's open, the question it asks in its own line (a one-of-a-kind token's move, a token menu's how many, a token
// made tonight's ✎ This token… box), and its 💠 New token box (docs/HOST-UX-SPEC.md 2.6), shared so that Shift+B (Play)
// opens or closes it, 👥 Players opening closes it, and a player's ＋ Give a token… or the stage's 💠 Make it a token…
// opens it for someone. Never saved: this window's only.

import type { Session, StatField } from '../../lib/model';
import type { TokenDraft } from '../../lib/newtoken';
import type { TokenAskReq } from '../rpg/hostops';

/**
 * What a new token is made from on the stage, as the 💠 New token box carries it until it's made: its step's words
 * ("from a picture on the stage"), and what making it does to the thing, in the same step (an adventure's object leaves
 * the map; a slide's picture is noted as given there), for the token made and the one player who got it. `slide`: the
 * moment whose placed items it changes (the step keeps that slide, so Undo puts it back).
 */
export interface MadeFrom {
  words: string;
  apply: (session: Session, f: StatField, to: string) => void;
  slide?: string;
}

/** The 💠 New token box, open: how it opens (its look and ticks), and what it's made from (none: a bare name). */
export interface BankMake {
  draft: TokenDraft;
  from?: MadeFrom;
}

/** Who the Bank opens for (its names row picks them) and, with `make`, its New token box open. */
export interface BankFor {
  to: string[];
  make?: BankMake;
}

export const bank = $state<{ open: boolean; ask: TokenAskReq | null; make: BankMake | null; for: BankFor | null }>({
  open: false,
  ask: null,
  make: null,
  for: null,
});

/** Shift+B: open the Bank, or close it when it's open. */
export function toggleBank(): void {
  bank.open = !bank.open;
  if (!bank.open) closeBank();
}

/** Close the Bank (its question and its New token box with it, as their Cancel). */
export function closeBank(): void {
  bank.open = false;
  bank.ask = null;
  bank.make = null;
  bank.for = null;
}

/** Open the Bank for players `to` (its names row picking them), with its New token box open when `make` is given. */
export function openBankFor(to: string[], make?: BankMake): void {
  bank.open = true;
  bank.ask = null;
  bank.for = { to, ...(make ? { make } : {}) };
}
