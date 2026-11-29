import type { StoreState } from "../slices";
import { selectMetadata } from "./shared";

export function selectStarterDeckForInvestigator(
  state: StoreState,
  code: string,
) {
  const starterDeck = state.starterDecks.find(
    (deck) => deck.investigator_code === code,
  );
  if (starterDeck) return starterDeck;

  const duplicateOfCode = selectMetadata(state).cards[code]?.duplicate_of_code;
  if (!duplicateOfCode) return undefined;

  return state.starterDecks.find(
    (deck) => deck.investigator_code === duplicateOfCode,
  );
}
