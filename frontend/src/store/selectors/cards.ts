import {
  type Card,
  type DeckOption,
  SPECIAL_CARD_CODES,
} from "@arkham-build/shared";
import { createSelector } from "reselect";
import type { Filter } from "@/utils/fp";
import { and, not, or } from "@/utils/fp";
import { isEmpty } from "@/utils/is-empty";
import { time, timeEnd } from "@/utils/time";
import { applyCardChanges } from "../lib/card-edits";
import { isUnlimitedAccessShown } from "../lib/limited-access";
import { getAdditionalDeckOptions } from "../lib/deck-options";
import {
  containsCard,
  filterCardPool,
  filterEncounterCards,
  filterInvestigatorAccess,
  filterInvestigatorWeaknessAccess,
  filterMythosCards,
  filterOfficial,
  filterOwnership,
  filterPlayerCards,
  filterSealed,
  filterType,
} from "../lib/filtering";
import { isResolvedDeck, type ResolvedDeck } from "../lib/types";
import type { StoreState } from "../slices";
import type { LimitedAccessFilter } from "../slices/lists.types";
import {
  selectBuildQlInterpreterWithOptions,
  selectCollection,
  selectLookupTables,
  selectMetadata,
  selectSettingsTabooId,
} from "./shared";

export type TargetDeck = "slots" | "extraSlots" | "both";

export type CardConstraints = {
  deck?: ResolvedDeck;
  targetDeck?: TargetDeck;
  // Use the deck taboo set or the user setting when this is undefined.
  tabooSetId?: number | null;
  ownership?: "owned" | "unowned" | "all";
  cardType?: "player" | "encounter" | "";
  fanMadeContent?: "official" | "fan-made" | "all";
  fanMadeCardCodes?: ReadonlySet<string>;
  filter?: Filter;
  showUnusableCards?: boolean;
  limitedAccess?: LimitedAccessFilter;
  matchBacks?: boolean;
  customizable?: "actual" | "all";
};

function usesBuildQl(option: DeckOption) {
  return (
    !!option.buildql_query ||
    !!option.option_select?.some((choice) => choice.buildql_query)
  );
}

const deckAccessEqual = (
  a: ResolvedDeck | undefined,
  b: ResolvedDeck | undefined,
) => {
  if (a === b) return true;
  if (!isResolvedDeck(a) || !isResolvedDeck(b)) {
    // oxlint-disable-next-line eqeqeq -- we want a shallow equality check in this context.
    return a == b;
  }

  if (
    a.id !== b.id ||
    a.taboo_id !== b.taboo_id ||
    a.date_update !== b.date_update ||
    a.metaParsed.buildql_deck_options_override !==
      b.metaParsed.buildql_deck_options_override
  ) {
    return false;
  }

  // Pool exceptions check whether a card is already in the deck.
  if (
    a.cardPool?.length ||
    b.cardPool?.length ||
    a.sealedDeck ||
    b.sealedDeck
  ) {
    return false;
  }

  // Compare resolved cards, not just codes: investigators can gain traits.
  const back = a.investigatorBack.card;
  if (
    a.investigatorFront.card !== b.investigatorFront.card ||
    back !== b.investigatorBack.card
  ) {
    return false;
  }

  // BuildQL options can read live quantities (e.g. in_deck).
  const options = getAdditionalDeckOptions(a);
  return (
    !back.deck_options?.some(usesBuildQl) &&
    !back.side_deck_options?.some(usesBuildQl) &&
    !options.some(usesBuildQl) &&
    JSON.stringify(options) === JSON.stringify(getAdditionalDeckOptions(b)) &&
    JSON.stringify(a.customizations) === JSON.stringify(b.customizations) &&
    JSON.stringify(a.selections) === JSON.stringify(b.selections)
  );
};

// Return the input so resultEqualityCheck can keep the previous deck reference
// when unrelated deck data changes.
const deckCacheDevModeChecks = {
  identityFunctionCheck: "never",
} as const;

const selectDeckCachedByCardAccess = createSelector(
  (_: StoreState, constraints: CardConstraints) => constraints.deck,
  (resolvedDeck) => resolvedDeck,
  {
    devModeChecks: deckCacheDevModeChecks,
    memoizeOptions: {
      resultEqualityCheck: deckAccessEqual,
    },
  },
);

export const selectDeckInvestigatorFilter = createSelector(
  selectMetadata,
  selectLookupTables,
  selectDeckCachedByCardAccess,
  (state: StoreState, constraints: CardConstraints) =>
    selectBuildQlInterpreterWithOptions(
      state,
      selectDeckCachedByCardAccess(state, constraints),
      constraints.matchBacks ?? false,
    ),
  (state: StoreState) => state.settings,
  (_: StoreState, constraints: CardConstraints) =>
    constraints.targetDeck ?? "slots",
  (_: StoreState, constraints: CardConstraints) =>
    constraints.showUnusableCards ?? false,
  (_: StoreState, constraints: CardConstraints) => constraints.limitedAccess,
  (_: StoreState, constraints: CardConstraints) =>
    constraints.customizable ?? "all",
  (
    metadata,
    lookupTables,
    resolvedDeck,
    buildQlInterpreter,
    settings,
    targetDeck,
    showUnusableCards,
    limitedAccess,
    customizable,
  ) => {
    if (!resolvedDeck) return undefined;

    const investigatorBack = resolvedDeck.investigatorBack.card;
    if (!investigatorBack) return undefined;

    if (showUnusableCards) {
      return and([
        not(filterType(["investigator", "story", "location"])),
        filterMythosCards,
        (card: Card) =>
          !lookupTables.relations.bonded[card.code] &&
          (card?.xp != null ||
            !card.restrictions ||
            card.restrictions?.investigator?.[card.code]),
      ]);
    }

    const ors = [];

    const investigatorFilter = filterInvestigatorAccess(
      investigatorBack,
      buildQlInterpreter,
      lookupTables,
      {
        additionalDeckOptions: getAdditionalDeckOptions(resolvedDeck),
        customizable: {
          properties: customizable,
          level: customizable,
        },
        investigatorFront: resolvedDeck.investigatorFront.card,
        selections: resolvedDeck.selections,
        targetDeck,
        limitedAccess,
      },
    );

    const weaknessFilter = isUnlimitedAccessShown(limitedAccess)
      ? filterInvestigatorWeaknessAccess(investigatorBack, lookupTables, {
          targetDeck,
        })
      : undefined;

    if (investigatorFilter) ors.push(investigatorFilter);
    if (weaknessFilter) ors.push(weaknessFilter);

    const investigatorAccessFilter = or(ors);

    const ands = [investigatorAccessFilter];

    const cardPool = resolvedDeck.cardPool;
    const sealedDeck = resolvedDeck.sealedDeck?.cards;

    if (!cardPool?.length && !sealedDeck) {
      return and(ands);
    }

    const cardInDeckFilter = (card: Card) => containsCard(resolvedDeck, card);

    const xpNullPoolFilter = (card: Card) => {
      if (card.subtype_code === "basicweakness") {
        // Allow basic weaknesses outside the pool only when the setting permits it.
        return (
          card.code === SPECIAL_CARD_CODES.RANDOM_BASIC_WEAKNESS ||
          !settings.useLimitedPoolForWeaknessDraw
        );
      }

      // Allow signature and campaign cards outside the pool.
      return (
        !card.duplicate_of_code &&
        card.xp == null &&
        (!!card.restrictions || !!card.encounter_code)
      );
    };

    if (cardPool?.length) {
      const cardPoolFilter = filterCardPool(cardPool, metadata, lookupTables);

      if (cardPoolFilter) {
        ands.push(or([cardPoolFilter, xpNullPoolFilter, cardInDeckFilter]));
      }
    }

    if (sealedDeck) {
      ands.push(
        or([
          filterSealed(sealedDeck, lookupTables),
          xpNullPoolFilter,
          cardInDeckFilter,
        ]),
      );
    }

    return and(ands);
  },
);

const customizationsEqual = (
  a: ResolvedDeck | undefined,
  b: ResolvedDeck | undefined,
) => {
  return isResolvedDeck(a) && isResolvedDeck(b)
    ? JSON.stringify(a.customizations) === JSON.stringify(b.customizations)
    : // oxlint-disable-next-line eqeqeq -- we want a shallow equality check in this context.
      a == b;
};

const selectDeckCachedByCustomizations = createSelector(
  (_: StoreState, constraints: CardConstraints) => constraints.deck,
  (resolvedDeck) => resolvedDeck,
  {
    devModeChecks: deckCacheDevModeChecks,
    memoizeOptions: {
      resultEqualityCheck: customizationsEqual,
    },
  },
);

const selectDeckCustomizations = createSelector(
  selectDeckCachedByCustomizations,
  (resolvedDeck) => resolvedDeck?.customizations,
);

const fanMadeDataEqual = (
  a: ResolvedDeck | undefined,
  b: ResolvedDeck | undefined,
) => {
  return isResolvedDeck(a) && isResolvedDeck(b)
    ? JSON.stringify(a.fanMadeData) === JSON.stringify(b.fanMadeData)
    : // oxlint-disable-next-line eqeqeq -- we want a shallow equality check in this context.
      a == b;
};

const selectDeckCachedByFanMadeData = createSelector(
  (_: StoreState, constraints: CardConstraints) => constraints.deck,
  (resolvedDeck) => resolvedDeck,
  {
    devModeChecks: deckCacheDevModeChecks,
    memoizeOptions: {
      resultEqualityCheck: fanMadeDataEqual,
    },
  },
);

const selectDeckFanMadeData = createSelector(
  selectDeckCachedByFanMadeData,
  (resolvedDeck) => resolvedDeck?.fanMadeData,
);

const selectInstalledFanMadeCardCodes = createSelector(
  (state: StoreState) => state.fanMadeData.projects,
  (projects) => {
    const codes = new Set<string>();
    for (const project of Object.values(projects)) {
      for (const card of project.data.cards) codes.add(card.code);
    }
    return codes;
  },
);

// Apply card changes before filters so access uses the changed card properties.
export const selectConstrainedCardPool = createSelector(
  selectMetadata,
  selectLookupTables,
  selectInstalledFanMadeCardCodes,
  (_: StoreState, constraints: CardConstraints) => constraints.filter,
  (_: StoreState, constraints: CardConstraints) => constraints.ownership,
  (_: StoreState, constraints: CardConstraints) => constraints.cardType,
  (_: StoreState, constraints: CardConstraints) => constraints.fanMadeContent,
  (_: StoreState, constraints: CardConstraints) => constraints.fanMadeCardCodes,
  selectDeckInvestigatorFilter,
  (state: StoreState, constraints: CardConstraints) =>
    constraints.tabooSetId !== undefined
      ? constraints.tabooSetId
      : constraints.deck
        ? constraints.deck.taboo_id
        : selectSettingsTabooId(state.settings, selectMetadata(state)),
  selectDeckCustomizations,
  selectDeckFanMadeData,
  selectCollection,
  (
    metadata,
    lookupTables,
    installedFanMadeCardCodes,
    filter,
    ownership,
    cardType,
    fanMadeContent,
    fanMadeCardCodes,
    deckInvestigatorFilter,
    tabooSetId,
    customizations,
    fanMadeData,
    collection,
  ) => {
    if (isEmpty(metadata.cards)) return undefined;

    time("select_base_list_cards");

    let filteredCards = Object.values(metadata.cards);

    if (tabooSetId || customizations) {
      filteredCards = filteredCards.map((card) =>
        applyCardChanges(card, metadata, tabooSetId, customizations),
      );
    }

    const baseFilters: Filter[] = [];

    if (filter) baseFilters.push(filter);

    // Include fan-made cards only from installed projects, the deck, or a preview.
    baseFilters.push((card: Card) =>
      Boolean(
        card.official ||
        fanMadeData?.cards?.[card.code] ||
        installedFanMadeCardCodes.has(card.code) ||
        fanMadeCardCodes?.has(card.code),
      ),
    );

    if (deckInvestigatorFilter) baseFilters.push(deckInvestigatorFilter);

    if (cardType === "player") {
      baseFilters.push(filterPlayerCards);
    } else if (cardType === "encounter") {
      baseFilters.push(filterEncounterCards);
    }

    filteredCards = filteredCards.filter(and(baseFilters));
    const totalCardCount = filteredCards.length;

    const userFilters: Filter[] = [];

    if (ownership && ownership !== "all") {
      userFilters.push((card: Card) => {
        const owned = filterOwnership({
          card,
          metadata,
          lookupTables,
          collection,
          showAllCards: false,
        });
        return ownership === "owned" ? owned : !owned;
      });
    }

    if (fanMadeContent === "official") {
      userFilters.push(filterOfficial);
    } else if (fanMadeContent === "fan-made") {
      userFilters.push(not(filterOfficial));
    }

    if (userFilters.length) {
      filteredCards = filteredCards.filter(and(userFilters));
    }

    timeEnd("select_base_list_cards");
    return { filteredCards, totalCardCount };
  },
);
