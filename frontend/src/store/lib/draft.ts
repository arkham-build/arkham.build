import type { Deck } from "@arkham-build/shared";
import type { StoreState } from "../slices";
import { resolveDeck } from "./resolve-deck";
import { ResolvedDeck } from "./types";
import { validateDeck } from "./deck-validation";
import {
  selectBuildQlInterpreter,
  selectLocaleSortingCollator,
  selectLookupTables,
  selectMetadata,
} from "../selectors/shared";
import { assert } from "@/utils/assert";
import { selectConstrainedCardPool } from "../selectors/cards";
import { isRewardCard } from "./filtering";

export function fillDeck(state: StoreState, deck: Deck) {
  const buildQlInterpreter = selectBuildQlInterpreter(state);
  const lookupTables = selectLookupTables(state);
  const metadata = selectMetadata(state);
  const collator = selectLocaleSortingCollator(state);

  const baseDeck = resolveDeck({ lookupTables, metadata }, collator, deck);
  validateSelectionsPresent(baseDeck);

  let currentDeck = deck;
  let valid = false;

  while (!valid) {
    const resolved = resolveDeck(
      { lookupTables, metadata },
      collator,
      currentDeck,
    );

    const validation = validateDeck(
      resolved,
      metadata,
      lookupTables,
      buildQlInterpreter,
    );

    if (validation.errors.find((e) => e.type === "TOO_MANY_CARDS")) {
      throw new Error("Drafted deck exceeds targeted deck size");
    }

    if (validation.valid) break;

    const cards = selectConstrainedCardPool(state, {
      deck: resolved,
      targetDeck: "slots",
      cardType: "player",
    });
    assert(cards?.filteredCards, "Could not construct card choices for deck");

    const choices = cards.filteredCards.filter(
      (c) =>
        c.xp === 0 &&
        !isRewardCard(c) &&
        (currentDeck.slots[c.code] ?? 0) < (c.deck_limit ?? 0),
    );

    const nextChoice = randomChoice(choices);
    assert(
      nextChoice,
      "Card pool exhausted before valid deck could be constructed",
    );

    currentDeck = {
      ...currentDeck,
      slots: {
        ...currentDeck.slots,
        [nextChoice.code]: (currentDeck.slots[nextChoice.code] ?? 0) + 1,
      },
    };
  }

  return currentDeck;
}

function validateSelectionsPresent(resolved: ResolvedDeck) {
  if (!resolved.selections) return;

  const selectionMissing = Object.values(resolved.selections).filter(
    (x) => x.value == null,
  );

  if (selectionMissing.length) {
    const missingNames = selectionMissing.map((x) => x.name).join(", ");
    throw new Error(
      `The following configuration options require a selection: ${missingNames}`,
    );
  }
}

function randomChoice<T extends readonly unknown[]>(
  values: T,
  indexBlacklist: readonly number[] = [],
): T[number] | undefined {
  const blockedIndices = new Set(indexBlacklist);

  const availableIndices = Array.from(values.keys()).filter(
    (index) => !blockedIndices.has(index),
  );

  if (!availableIndices.length) return undefined;

  const index =
    availableIndices[Math.floor(Math.random() * availableIndices.length)];

  return values[index];
}
