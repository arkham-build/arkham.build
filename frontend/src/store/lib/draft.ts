import {
  type Card,
  type Deck,
  SPECIAL_CARD_CODES,
  canonicalCardName,
  cardLevel,
  countExperience,
} from "@arkham-build/shared";
import { assert } from "@/utils/assert";
import { getCanonicalCardCode, splitMultiValue } from "@/utils/card-utils";
import { selectConstrainedCardPool } from "../selectors/cards";
import {
  selectBuildQlInterpreter,
  selectLocaleSortingCollator,
  selectLookupTables,
  selectMetadata,
} from "../selectors/shared";
import type { StoreState } from "../slices";
import { decodeDeckMeta } from "./deck-meta";
import { countsTowardDeckSize } from "./deck-stats";
import {
  type DeckCompositionMinimum,
  isDeckOptionsError,
  isTooFewCardsError,
  validateDeck,
} from "./deck-validation";
import { isRewardCard } from "./filtering";
import { getDeckLimitOverride, resolveDeck } from "./resolve-deck";
import { decodeExtraSlots, encodeExtraSlots } from "./slots";
import type { ResolvedDeck } from "./types";

const MAX_SEARCH_STATES = 5_000;

type DraftTarget = "slots" | "extraSlots";

type DraftChoice = {
  card: Card;
  available: number;
};

export function fillDeck(state: StoreState, deck: Deck) {
  const buildQlInterpreter = selectBuildQlInterpreter(state);
  const lookupTables = selectLookupTables(state);
  const metadata = selectMetadata(state);
  const collator = selectLocaleSortingCollator(state);
  const deps = { lookupTables, metadata };
  const visited = new Set<string>();

  const baseDeck = resolveDeck(deps, collator, deck);
  validateSelectionsPresent(baseDeck);

  const firstTarget = baseDeck.hasExtraDeck ? "extraSlots" : "slots";
  const result = search(
    deck,
    firstTarget,
    createCardPool(baseDeck, firstTarget),
  );
  assert(result, "Card pool exhausted before valid deck could be constructed");
  return result;

  function search(
    currentDeck: Deck,
    target: DraftTarget,
    pool?: readonly Card[],
  ): Deck | undefined {
    const extraSlots = decodeExtraSlots(decodeDeckMeta(currentDeck));
    const key = JSON.stringify([
      target,
      Object.entries(currentDeck.slots).sort(([a], [b]) => a.localeCompare(b)),
      Object.entries(extraSlots).sort(([a], [b]) => a.localeCompare(b)),
    ]);
    if (visited.has(key)) return undefined;

    assert(
      visited.size < MAX_SEARCH_STATES,
      "Draft search limit reached before a valid deck could be constructed",
    );
    visited.add(key);

    const resolved = resolveDeck(deps, collator, currentDeck);
    const validation = validateDeck(
      resolved,
      metadata,
      lookupTables,
      buildQlInterpreter,
      target,
    );
    if (validation.valid) {
      if (target === "extraSlots") {
        return search(currentDeck, "slots");
      }

      return validateDeck(resolved, metadata, lookupTables, buildQlInterpreter)
        .valid
        ? currentDeck
        : undefined;
    }

    const minimums: DeckCompositionMinimum[] = [];
    let remainingSlots = 0;

    for (const error of validation.errors) {
      if (isTooFewCardsError(error) && error.details.target === target) {
        remainingSlots = error.details.countRequired - error.details.count;
      } else if (isDeckOptionsError(error) && error.details.minimum) {
        minimums.push(error.details.minimum);
      } else {
        return undefined;
      }
    }

    const currentPool = pool ?? createCardPool(resolved, target);
    const choices = availableChoices(resolved, currentPool, target);
    const canChangePool = choices.some(({ card }) =>
      changesCardPool(card, target),
    );
    const sizeChanges = target === "slots" ? choices : [];

    // Include possible size changes before rejecting a path for lack of space.
    const possibleSlots =
      remainingSlots +
      sizeChanges.reduce(
        (total, { card, available }) =>
          total + Math.max(card.deck_requirements?.size ?? 0, 0) * available,
        0,
      );

    const minimumSlots =
      remainingSlots +
      sizeChanges.reduce(
        (total, { card, available }) =>
          total + Math.min(card.deck_requirements?.size ?? 0, 0) * available,
        0,
      );

    const capacity = choices.reduce(
      (total, { card, available }) =>
        total + (countsTowardTargetSize(card, target) ? available : 0),
      0,
    );

    if (
      !canChangePool &&
      (capacity < minimumSlots ||
        !minimums.every((minimum) =>
          canMeetMinimum(minimum, choices, possibleSlots, target),
        ))
    ) {
      return undefined;
    }

    while (choices.length) {
      const requiredChoices = minimums.length
        ? choices.filter(({ card }) =>
            minimums.some((minimum) =>
              compositionGroups(card, minimum).some(
                (group) => minimum.counts[group] < minimum.count,
              ),
            ),
          )
        : [];
      const candidates = requiredChoices.length ? requiredChoices : choices;
      const choice = candidates[Math.floor(Math.random() * candidates.length)];
      const [{ card }] = choices.splice(choices.indexOf(choice), 1);

      const next = search(
        addCard(currentDeck, resolved, target, card),
        target,
        changesCardPool(card, target) ? undefined : currentPool,
      );
      if (next) return next;
    }

    return undefined;
  }

  function createCardPool(resolved: ResolvedDeck, target: DraftTarget): Card[] {
    const pool = selectConstrainedCardPool(state, {
      deck: resolved,
      targetDeck: target,
      cardType: "player",
      customizable: "actual",
    });
    assert(pool, "Could not construct card choices for deck");

    const cards = new Map<string, Card>();
    for (const card of pool.filteredCards) {
      if (
        cardLevel(card) !== 0 ||
        countExperience(card, 1) !== 0 ||
        isRewardCard(card)
      ) {
        continue;
      }

      const canonicalCode = getCanonicalCardCode(card);
      if (!cards.has(canonicalCode) || card.code === canonicalCode) {
        cards.set(canonicalCode, card);
      }
    }
    return [...cards.values()];
  }

  function availableChoices(
    resolved: ResolvedDeck,
    pool: readonly Card[],
    target: DraftTarget,
  ): DraftChoice[] {
    const countsByName = new Map<string, number>();
    const countsByCode = new Map<string, number>();

    for (const deckTarget of ["slots", "extraSlots"] as const) {
      for (const [code, quantity] of Object.entries(
        resolved[deckTarget] ?? {},
      )) {
        const card = resolved.cards[deckTarget][code]?.card;
        if (!card || card.xp == null) continue;

        const canonicalCode = getCanonicalCardCode(card);
        countsByCode.set(
          canonicalCode,
          (countsByCode.get(canonicalCode) ?? 0) + quantity,
        );

        if (deckTarget !== target) continue;

        const ignored =
          target === "slots" ? (resolved.ignoreDeckLimitSlots?.[code] ?? 0) : 0;
        const name = canonicalCardName(card);
        countsByName.set(
          name,
          (countsByName.get(name) ?? 0) + quantity - ignored,
        );
      }
    }

    const choices: DraftChoice[] = [];
    const hasSingletonLimit =
      (target === "extraSlots" &&
        resolved.investigatorBack.card.code ===
          SPECIAL_CARD_CODES.PARALLEL_JIM) ||
      !!resolved.slots[SPECIAL_CARD_CODES.UNDERWORLD_SUPPORT];

    for (const card of pool) {
      const canonicalCode = getCanonicalCardCode(card);

      const limit = hasSingletonLimit
        ? 1
        : card.myriad
          ? 3
          : (card.deck_limit ?? 0);

      const sealedLimit = getDeckLimitOverride(lookupTables, resolved, card);

      const available = Math.min(
        limit - (countsByName.get(canonicalCardName(card)) ?? 0),
        sealedLimit == null
          ? Infinity
          : sealedLimit - (countsByCode.get(canonicalCode) ?? 0),
      );

      if (available > 0) {
        choices.push({ card, available });
      }
    }

    return choices;
  }
}

function addCard(
  deck: Deck,
  resolved: ResolvedDeck,
  target: DraftTarget,
  card: Card,
): Deck {
  const slots = {
    ...resolved[target],
    [card.code]: (resolved[target]?.[card.code] ?? 0) + 1,
  };

  return target === "slots"
    ? { ...deck, slots }
    : {
        ...deck,
        meta: JSON.stringify({
          ...resolved.metaParsed,
          extra_deck: encodeExtraSlots(slots),
        }),
      };
}

function changesCardPool(card: Card, target: DraftTarget) {
  return (
    target === "slots" && ("deck_options" in card || "restrictions" in card)
  );
}

function countsTowardTargetSize(card: Card, target: DraftTarget) {
  return target === "extraSlots" || countsTowardDeckSize(card);
}

function canMeetMinimum(
  minimum: DeckCompositionMinimum,
  choices: DraftChoice[],
  remainingSlots: number,
  target: DraftTarget,
) {
  const contributions = choices.map(({ card, available }) => ({
    card,
    available,
    groups: compositionGroups(card, minimum),
  }));
  const deficits: number[] = [];

  for (const [group, count] of Object.entries(minimum.counts)) {
    let possible = count;
    let free = count;

    for (const contribution of contributions) {
      if (!contribution.groups.includes(group)) continue;
      possible += contribution.available;
      if (!countsTowardTargetSize(contribution.card, target)) {
        free += contribution.available;
      }
    }

    if (possible >= minimum.count) {
      deficits.push(Math.max(minimum.count - free, 0));
    }
  }

  if (deficits.length < minimum.groups) return false;

  const required = deficits.sort((a, b) => a - b).slice(0, minimum.groups);
  // One card can satisfy several groups, such as two classes on a multiclass card.
  const maxOverlap = Math.max(
    1,
    ...contributions.map(({ groups }) => groups.length),
  );

  const lowerBound = Math.max(
    0,
    ...required,
    Math.ceil(required.reduce((sum, deficit) => sum + deficit, 0) / maxOverlap),
  );

  return lowerBound <= remainingSlots;
}

function compositionGroups(card: Card, minimum: DeckCompositionMinimum) {
  const groups =
    minimum.property === "faction"
      ? [card.faction_code, card.faction2_code, card.faction3_code]
      : minimum.property === "type"
        ? [card.type_code]
        : splitMultiValue(card.real_traits);

  return [...new Set(groups)].filter(
    (group): group is string => group != null && group in minimum.counts,
  );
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
