import type {
  Card,
  CardTagsState,
  Cycle,
  Pack,
  Slots,
} from "@arkham-build/shared";
import {
  ASSET_SLOT_ORDER,
  CARD_TAG_FAVORITE_ID,
  FACTION_ORDER,
  type FactionName,
  normalizeCardTagName,
  SKILL_KEYS,
  type SkillKey,
  SPECIAL_CARD_CODES,
} from "@arkham-build/shared";
import { createSelector, lruMemoize } from "reselect";
import {
  displayAttribute,
  official,
  splitMultiValue,
} from "@/utils/card-utils";
import { inferChapterNumber } from "@/utils/chapters";
import {
  CYCLES_WITH_STANDALONE_PACKS,
  NO_SLOT_STRING,
} from "@/utils/constants";
import {
  isDeckbuildingPoolPack,
  resolveLimitedPoolPacks,
} from "@/utils/environments";
import {
  capitalize,
  displayPackName,
  formatTabooSet,
} from "@/utils/formatting";
import type { Filter } from "@/utils/fp";
import { and, or } from "@/utils/fp";
import i18n from "@/utils/i18n";
import { isEmpty } from "@/utils/is-empty";
import { time, timeEnd } from "@/utils/time";
import type { Interpreter } from "../lib/buildql/interpreter";
import { parse as parseBuildQl } from "../lib/buildql/parser";
import {
  getCardTagFilterCode,
  getCardTagNameFromFilterCode,
  mergeCardTagNames,
  resolveCardTagCardCode,
} from "../lib/card-tags";
import {
  filterActions,
  filterAssets,
  filterBacksides,
  filterCardTags,
  filterCost,
  filterCycleCode,
  filterDuplicates,
  filterDuplicatesFromContext,
  filterEncounterCards,
  filterEncounterCode,
  filterFactions,
  filterHealthProp,
  filterIllustrator,
  filterInvestigatorAccess,
  filterInvestigatorSkills,
  filterInvestigatorWeaknessAccess,
  filterLevel,
  filterMythosCards,
  filterPackCode,
  filterPlayerCards,
  filterProperties,
  filterSkillIcons,
  filterSubtypes,
  filterTabooSet,
  filterTraits,
  filterType,
} from "../lib/filtering";
import { getGroupedCards } from "../lib/grouping";
import { formatLimitedAccessLabel } from "../lib/limited-access";
import type { LookupTables } from "../lib/lookup-tables.types";
import { resolveCardWithRelations } from "../lib/resolve-card";
import { applySearch, prepareSearchContent } from "../lib/searching";
import {
  makeSortFunction,
  sortByEncounterSet,
  sortByName,
} from "../lib/sorting";
import type { ResolvedDeck } from "../lib/types";
import type { StoreState } from "../slices";
import {
  isFanMadeContentFilterObject,
  isMultiSelectFilter,
} from "../slices/lists.type-guards";
import type {
  AssetFilter,
  CardTypeFilter,
  CostFilter,
  FanMadeContentFilter,
  FilterMapping,
  HealthFilter,
  InvestigatorSkillsFilter,
  LevelFilter,
  LimitedAccessFilter,
  List,
  MultiselectFilter,
  OwnershipFilter,
  PropertiesFilter,
  SanityFilter,
  SelectFilter,
  SkillIconsFilter,
  SubtypeFilter,
} from "../slices/lists.types";
import type { Metadata } from "../slices/metadata.types";
import {
  type CardConstraints,
  selectConstrainedCardPool,
  selectDeckInvestigatorFilter,
  type TargetDeck,
} from "./cards";
import {
  selectActiveList,
  selectBuildQlInterpreter,
  selectLocaleSortingCollator,
  selectLookupTables,
  selectMetadata,
  selectRelationsContentFilter,
  selectSettingsTabooId,
  selectTraitMapper,
} from "./shared";

export type CardGroup = {
  type: string;
  key: string;
};

export type ListState = {
  cards: Card[];
  groupCounts: number[];
  groups: CardGroup[];
  key: string;
  packQuantities?: Slots;
  totalCardCount: number;
};

const EMPTY_CARD_TAG_STATE: CardTagsState = {
  tags: [],
  cardTags: {},
  favorites: {},
};

const selectActiveCardTagState = createSelector(
  selectActiveList,
  (state: StoreState) => state.cardTags,
  (activeList, cardTags) =>
    listUsesCardTagFilter(activeList) ? cardTags : EMPTY_CARD_TAG_STATE,
);

function listUsesCardTagFilter(list: List | undefined) {
  if (!list?.filtersEnabled) return false;

  for (const [id] of list.filters.entries()) {
    const filter = list.filterValues[id];
    if (filter?.type !== "card_tags") continue;

    return (filter.value as MultiselectFilter).length > 0;
  }

  return false;
}

function evaluateBuildQlSearch(value: string, buildQlInterpreter: Interpreter) {
  try {
    return buildQlInterpreter.evaluate(parseBuildQl(value));
  } catch {
    return undefined;
  }
}

function makeUserFilter(
  metadata: Metadata,
  lookupTables: LookupTables,
  cardTags: CardTagsState,
  list: List,
  resolvedDeck: ResolvedDeck | undefined,
  targetDeck: TargetDeck | undefined,
  buildQlInterpreter: Interpreter,
) {
  const filters: Filter[] = [];

  if (!list.filtersEnabled) return and(filters);

  list.filters.forEach((_, id) => {
    const filterValue = list.filterValues[id];
    if (!filterValue) return;

    switch (filterValue.type) {
      case "action": {
        const value = filterValue.value as MultiselectFilter;
        if (value.length) {
          filters.push(filterActions(value, lookupTables.actions));
        }
        break;
      }

      case "asset": {
        const value = filterValue.value as AssetFilter;
        const filter = filterAssets(value, lookupTables);
        if (filter) filters.push(filter);
        break;
      }

      case "card_tags": {
        const value = filterValue.value as MultiselectFilter;
        const filter = filterCardTags(
          value,
          cardTags,
          metadata,
          lookupTables.relations.fronts,
          resolvedDeck,
        );
        if (filter) filters.push(filter);
        break;
      }

      case "cost": {
        const value = filterValue.value as CostFilter;
        if (value.range) filters.push(filterCost(value));
        break;
      }

      case "cycle": {
        const value = filterValue.value as MultiselectFilter;
        if (value.length) {
          const filter = filterCycleCode(value, metadata);
          if (filter) filters.push(filter);
        }
        break;
      }

      case "encounter_set": {
        const value = filterValue.value as MultiselectFilter;
        if (value.length) filters.push(filterEncounterCode(value));
        break;
      }

      case "faction": {
        const value = filterValue.value as MultiselectFilter;
        if (value.length) filters.push(filterFactions(value));
        break;
      }

      case "investigator": {
        const value = filterValue.value as string | undefined;

        if (value) {
          const filter: Filter[] = [(card) => card.code === value];
          const accessFilter = filterInvestigatorAccess(
            metadata.cards[value],
            buildQlInterpreter,
            lookupTables,
            {
              customizable: {
                properties: "all",
                level: "all",
              },
              targetDeck,
            },
          );
          const weaknessFilter = filterInvestigatorWeaknessAccess(
            metadata.cards[value],
            lookupTables,
            { targetDeck },
          );

          if (accessFilter) filter.push(accessFilter);
          if (weaknessFilter) filter.push(weaknessFilter);

          filters.push(or(filter));
        }

        break;
      }

      case "level": {
        const value = filterValue.value as LevelFilter;

        if (value.range) {
          if (resolvedDeck) {
            filters.push(
              filterLevel(value, buildQlInterpreter, lookupTables, {
                checkEffectiveLevel: true,
                investigator: resolvedDeck?.investigatorBack?.card,
              }),
            );
          } else {
            const filterIndex = list.filters.indexOf("investigator");
            const filterValue = filterIndex
              ? list.filterValues[filterIndex]?.value
              : undefined;
            const investigator = filterValue
              ? metadata.cards[filterValue as string]
              : undefined;
            filters.push(
              filterLevel(value, buildQlInterpreter, lookupTables, {
                checkEffectiveLevel: true,
                investigator,
              }),
            );
          }
        }

        break;
      }

      case "pack": {
        const value = filterValue.value as MultiselectFilter;
        if (value.length) {
          const filter = filterPackCode(value, metadata, lookupTables);
          if (filter) filters.push(filter);
        }
        break;
      }

      case "properties": {
        const value = filterValue.value as PropertiesFilter;
        filters.push(filterProperties(value, lookupTables));
        break;
      }

      case "skill_icons": {
        const value = filterValue.value as SkillIconsFilter;
        filters.push(filterSkillIcons(value));
        break;
      }

      case "taboo_set": {
        const value = filterValue.value as number | undefined;
        if (value != null) filters.push(filterTabooSet(value, metadata));
        break;
      }

      case "trait": {
        const value = filterValue.value as MultiselectFilter;
        if (value.length) filters.push(filterTraits(value));
        break;
      }

      case "type": {
        const value = filterValue.value as MultiselectFilter;
        if (value.length) filters.push(filterType(value));
        break;
      }

      case "health":
      case "sanity": {
        const value = filterValue.value as [number, number] | undefined;
        if (value) {
          filters.push(filterHealthProp(value, false, filterValue.type));
        }
        break;
      }

      case "investigator_skills": {
        const value = filterValue.value as InvestigatorSkillsFilter;
        filters.push(filterInvestigatorSkills(value));
        break;
      }

      case "investigator_card_access": {
        const value = filterValue.value as MultiselectFilter;
        if (value.length) {
          const filter = (card: Card) => {
            if (card.type_code !== "investigator") return false;

            const filter = filterInvestigatorAccess(
              card,
              buildQlInterpreter,
              lookupTables,
              {
                customizable: {
                  properties: "all",
                  level: "all",
                },
                targetDeck: "both",
              },
            );

            if (!filter) return false;
            return value.every((code) => filter(metadata.cards[code]));
          };

          filters.push(filter);
        }
        break;
      }

      case "illustrator": {
        const value = filterValue.value as MultiselectFilter;
        if (value.length) {
          filters.push(filterIllustrator(value));
        }

        break;
      }

      case "subtype": {
        const value = filterValue.value as SubtypeFilter;
        if (value) {
          filters.push(filterSubtypes(value));
        }
        break;
      }

      // These filters are handled in the "system" filter of the list since they should
      // be reflected in the choices available to the user.
      // For instance, it does not make sense to show weakness or non-collection card traits
      // as options in the trait filter.
      // TODO: At some point, we might want to refactor the store data structure to reflect this.
      case "fan_made_content":
      case "card_type":
      case "limited_access":
      case "ownership": {
        break;
      }
    }
  });

  return filters.length ? and(filters) : undefined;
}

export const selectActiveListFilters = (state: StoreState) => {
  const active = selectActiveList(state);
  return active ? active.filters : [];
};

export const selectActiveListFilter = createSelector(
  selectActiveList,
  (_: StoreState, id: number) => id,
  (list, id) => {
    return list ? list.filterValues[id] : undefined;
  },
);

export function selectCanonicalTabooSetId(
  state: StoreState,
  resolvedDeck: ResolvedDeck | undefined,
) {
  if (resolvedDeck) return resolvedDeck.taboo_id;

  const filterValue = selectActiveTabooSetFilterValue(state);
  if (filterValue != null) return filterValue;

  return selectListTabooSetId(state);
}

export function selectListTabooSetId(state: StoreState) {
  const activeList = selectActiveList(state);

  if (activeList?.tabooSetOverride !== undefined) {
    return activeList.tabooSetOverride;
  }

  return selectSettingsTabooId(state.settings, selectMetadata(state));
}

export function selectActiveTabooSetFilterValue(state: StoreState) {
  const filters = selectActiveListFilters(state);
  const filterId = filters.indexOf("taboo_set");
  const filterValue =
    filterId >= 0 ? selectActiveListFilter(state, filterId) : undefined;

  return typeof filterValue?.value === "number" ? filterValue.value : undefined;
}

function selectShowUnusableCards(state: StoreState) {
  return (
    state.ui.showUnusableCards && !!selectActiveList(state)?.filtersEnabled
  );
}

const selectListCardConstraints = createSelector(
  selectActiveList,
  selectCanonicalTabooSetId,
  (_: StoreState, resolvedDeck: ResolvedDeck | undefined) => resolvedDeck,
  (
    _: StoreState,
    __: ResolvedDeck | undefined,
    targetDeck: TargetDeck | undefined,
  ) => targetDeck,
  selectShowUnusableCards,
  (list, tabooSetId, deck, targetDeck, showUnusableCards): CardConstraints => {
    const filterValues = Object.values(list?.filterValues ?? {});
    const limitedAccess = list?.filtersEnabled
      ? filterValues.find((filter) => filter.type === "limited_access")
      : undefined;

    return {
      deck,
      targetDeck,
      tabooSetId,
      showUnusableCards,
      limitedAccess: limitedAccess?.value as LimitedAccessFilter | undefined,
      filter: list?.systemFilter,
      fanMadeCardCodes: list?.fanMadeCardCodes,
      matchBacks: !!list?.search.includeBacks,
      ownership: filterValues.find((filter) => filter.type === "ownership")
        ?.value as OwnershipFilter | undefined,
      cardType: filterValues.find((filter) => filter.type === "card_type")
        ?.value as CardTypeFilter | undefined,
      fanMadeContent: filterValues.find(
        (filter) => filter.type === "fan_made_content",
      )?.value as FanMadeContentFilter | undefined,
    };
  },
);

function selectBaseListCards(
  state: StoreState,
  resolvedDeck: ResolvedDeck | undefined,
  targetDeck: TargetDeck | undefined,
) {
  return selectConstrainedCardPool(
    state,
    selectListCardConstraints(state, resolvedDeck, targetDeck),
  );
}

function selectPrintingFilter(state: StoreState, key: "pack" | "cycle") {
  const list = selectActiveList(state);
  if (!list?.filtersEnabled) return undefined;
  const value = list.filterValues[list.filters.indexOf(key)]?.value;
  return isMultiSelectFilter(value) ? value : undefined;
}

const selectListPrintings = createSelector(
  selectBaseListCards,
  selectMetadata,
  selectLookupTables,
  (_: StoreState, deck: ResolvedDeck | undefined) => deck,
  (state: StoreState) => state.settings.collection,
  selectShowUnusableCards,
  (state: StoreState) => selectPrintingFilter(state, "pack"),
  (state: StoreState) => selectPrintingFilter(state, "cycle"),
  (
    base,
    metadata,
    lookupTables,
    deck,
    collection,
    showUnusableCards,
    pack,
    cycle,
  ) => {
    if (!base) return undefined;

    const { filteredCards } = base;
    let totalCardCount = base.totalCardCount;

    const duplicateFilter = showUnusableCards
      ? undefined
      : filterDuplicatesFromContext(
          filteredCards,
          { pack, cycle },
          metadata,
          lookupTables,
          deck,
          collection,
        );

    if (duplicateFilter) {
      for (const card of filteredCards) {
        if (!duplicateFilter(card)) totalCardCount -= 1;
      }
    }

    return { filteredCards, totalCardCount, duplicateFilter };
  },
);

const selectPreparedSearchContent = createSelector(
  selectBaseListCards,
  selectMetadata,
  (state: StoreState) => selectActiveList(state)?.search.includeName,
  (state: StoreState) => selectActiveList(state)?.search.includeGameText,
  (state: StoreState) => selectActiveList(state)?.search.includeFlavor,
  (state: StoreState) => selectActiveList(state)?.search.includeBacks,
  (state: StoreState) => state.settings.locale,
  () => i18n.t("common.victory"),
  () => i18n.t("common.vengeance"),
  (
    base,
    metadata,
    includeName,
    includeGameText,
    includeFlavor,
    includeBacks,
    language,
    victory,
    vengeance,
  ) => {
    if (!base) return undefined;
    return prepareSearchContent(
      base.filteredCards,
      metadata,
      {
        includeName: !!includeName,
        includeGameText: !!includeGameText,
        includeFlavor: !!includeFlavor,
        includeBacks: !!includeBacks,
      },
      language,
      { victory, vengeance },
    );
  },
  // Retain only the current prepared corpus rather than every option/locale.
  { memoize: lruMemoize, memoizeOptions: { maxSize: 1 } },
);

export function selectListSearchContent(
  state: StoreState,
  deck: ResolvedDeck | undefined,
  targetDeck: TargetDeck | undefined,
) {
  // Bypass the cache without evicting it when the query needs no text matching.
  const search = selectActiveList(state)?.search;

  if (
    !search?.value ||
    search.mode === "buildql" ||
    selectMetadata(state).cards[search.value]
  ) {
    return undefined;
  }

  return selectPreparedSearchContent(state, deck, targetDeck);
}

export const selectListCards = createSelector(
  selectMetadata,
  selectLookupTables,
  selectActiveList,
  selectListPrintings,
  selectLocaleSortingCollator,
  selectBuildQlInterpreter,
  selectListSearchContent,
  selectActiveCardTagState,
  (_: StoreState, resolvedDeck: ResolvedDeck | undefined) => resolvedDeck,
  (
    _: StoreState,
    __: ResolvedDeck | undefined,
    targetDeck: TargetDeck | undefined,
  ) => targetDeck,
  (
    _: StoreState,
    __: ResolvedDeck | undefined,
    ___: TargetDeck | undefined,
    includePackQuantities = false,
  ) => includePackQuantities,
  (
    metadata,
    lookupTables,
    activeList,
    baseFilterResult,
    sortingCollator,
    buildQlInterpreter,
    searchContent,
    cardTags,
    deck,
    targetDeck,
    includePackQuantities,
  ) => {
    if (!baseFilterResult || !activeList) return undefined;

    time("select_list_cards");
    let filteredCards = baseFilterResult.filteredCards;
    const { totalCardCount, duplicateFilter } = baseFilterResult;

    const search = activeList.search;

    if (search.value) {
      if (search.mode === "buildql") {
        const buildQlSearchValue = search.buildQlSearchValue ?? search.value;
        const buildQlSearch = evaluateBuildQlSearch(
          buildQlSearchValue,
          buildQlInterpreter,
        );

        if (buildQlSearch) {
          try {
            filteredCards = filteredCards.filter(buildQlSearch);
          } catch {}
        }
      } else {
        filteredCards = applySearch(
          search,
          filteredCards,
          metadata,
          searchContent,
        );
      }
    }

    // apply user filters.
    const userFilter = makeUserFilter(
      metadata,
      lookupTables,
      cardTags,
      activeList,
      deck,
      targetDeck,
      buildQlInterpreter,
    );

    if (userFilter) {
      filteredCards = filteredCards.filter(
        (card: Card) =>
          userFilter(card) ||
          // surface cards where the backside matches the filter
          (!!card.back_link_id &&
            metadata.cards[card.back_link_id] &&
            userFilter(metadata.cards[card.back_link_id])),
      );
    }

    const matchingQuantityCardsByCode = includePackQuantities
      ? indexCardsByCode(filteredCards)
      : undefined;

    if (duplicateFilter) {
      filteredCards = filteredCards.filter(duplicateFilter);
    }

    const cards: Card[] = [];
    const groups: CardGroup[] = [];
    const groupCounts: number[] = [];

    const groupedCards = getGroupedCards(
      activeList.display.grouping,
      filteredCards,
      makeSortFunction(activeList.display.sorting, metadata, sortingCollator),
      metadata,
      sortingCollator,
      activeList.groupOrder,
    );

    for (const group of groupedCards.data) {
      cards.push(...group.cards);

      groups.push({
        key: group.key,
        type: group.type,
      });

      groupCounts.push(group.cards.length);
    }

    timeEnd("select_list_cards");

    return {
      key: activeList.key,
      groups,
      cards,
      groupCounts,
      packQuantities: matchingQuantityCardsByCode
        ? resolvePackQuantities(
            cards,
            matchingQuantityCardsByCode,
            lookupTables,
          )
        : undefined,
      totalCardCount,
    } as ListState;
  },
);

function indexCardsByCode(cards: Card[]): Map<string, Card> {
  const cardsByCode = new Map<string, Card>();

  for (const card of cards) {
    cardsByCode.set(card.code, card);
  }

  return cardsByCode;
}

function resolvePackQuantities(
  cards: Card[],
  matchingCardsByCode: Map<string, Card>,
  lookupTables: LookupTables,
): Slots {
  return cards.reduce<Slots>((quantities, card) => {
    const duplicateCodes = Object.keys(
      lookupTables.relations.duplicates[card.code] ?? {},
    );

    quantities[card.code] = [card.code, ...duplicateCodes].reduce(
      (highest, code) => {
        const matchingCard = matchingCardsByCode.get(code);
        return matchingCard
          ? Math.max(highest, matchingCard.quantity)
          : highest;
      },
      card.quantity,
    );

    return quantities;
  }, {});
}

export const selectCardRelationsResolver = createSelector(
  selectMetadata,
  selectLookupTables,
  selectLocaleSortingCollator,
  (metadata, lookupTables, collator) => {
    return (code: string) => {
      // for the current use case (investigator signatures), customizations and taboo are irrelevant.
      return resolveCardWithRelations(
        { metadata, lookupTables },
        collator,
        code,
        undefined,
        undefined,
        true,
      );
    };
  },
);

export const selectListFilterProperties = createSelector(
  selectMetadata,
  selectLookupTables,
  selectBaseListCards,
  (metadata, lookupTables, baseFilterResult) => {
    time("select_card_list_properties");

    const actionTable = lookupTables.actions;

    const cost = { min: Number.MAX_SAFE_INTEGER, max: 0 };
    const health = { min: Number.MAX_SAFE_INTEGER, max: 0 };
    const sanity = { min: Number.MAX_SAFE_INTEGER, max: 0 };

    const skills = SKILL_KEYS.reduce(
      (acc, key) => {
        acc[key as SkillKey] = { min: Number.MAX_SAFE_INTEGER, max: 0 };
        return acc;
      },
      {} as Record<SkillKey, { min: number; max: number }>,
    );

    const actions = new Set<string>();
    const cardTypes = new Set<string>();
    const encounterSets = new Set<string>();
    const factions = new Set<string>();
    const illustrators = new Set<string>();
    const investigators = new Set<string>();
    const levels = new Set<number | null>();
    const packs = new Set<string>();
    const traits = new Set<string>();
    const types = new Set<string>();

    if (baseFilterResult?.filteredCards) {
      for (const card of baseFilterResult.filteredCards) {
        if (card.type_code === "investigator") {
          investigators.add(card.code);
        }

        if (card.encounter_code) {
          cardTypes.add("encounter");
        } else {
          cardTypes.add("player");
        }

        levels.add(card.xp ?? null);
        types.add(card.type_code);

        packs.add(card.pack_code);
        const pack = metadata.packs[card.pack_code];

        if (official(pack) && !pack?.reprint_type) {
          const cycle = metadata.cycles[pack?.cycle_code];
          const reprintPackId = `${cycle?.code}${card.encounter_code ? "c" : "p"}`;
          const reprintPack = metadata.packs[reprintPackId];
          if (reprintPack?.reprint_type) packs.add(reprintPack.code);
        }

        if (card.encounter_code) {
          encounterSets.add(card.encounter_code);
        }

        factions.add(card.faction_code);

        if (card.faction2_code) {
          factions.add(card.faction2_code);
        }

        if (card.faction3_code) {
          factions.add(card.faction3_code);
        }

        if (card.illustrator) {
          illustrators.add(card.illustrator);
        }

        if (card.back_illustrator) {
          illustrators.add(card.back_illustrator);
        }

        if (card.cost != null) {
          cost.min = Math.min(cost.min, Math.max(card.cost, 0));
          cost.max = Math.max(cost.max, Math.max(card.cost, 0));
        }

        // filter out enemies.
        if (card.type_code === "asset" || card.type_code === "investigator") {
          health.min = Math.min(health.min, Math.max(card.health ?? 0, 0));
          sanity.min = Math.min(sanity.min, Math.max(card.sanity ?? 0, 0));
        }

        if (card.health) {
          health.max = Math.max(health.max, card.health);
        }

        if (card.sanity) {
          sanity.max = Math.max(sanity.max, card.sanity);
        }

        for (const _skill of Object.keys(skills)) {
          const skill = _skill as SkillKey;

          const value = card[`skill_${skill}`];

          if (skills[skill] && value != null && value >= 0) {
            skills[skill].min = Math.min(skills[skill].min, value);
            skills[skill].max = Math.max(skills[skill].max, value);
          }
        }

        for (const trait of splitMultiValue(card.real_traits)) {
          traits.add(trait);
        }

        for (const trait of splitMultiValue(card.real_back_traits)) {
          traits.add(trait);
        }
      }

      for (const [key, table] of Object.entries(actionTable)) {
        for (const card of baseFilterResult.filteredCards) {
          if (actions.has(key)) {
            break;
          }

          if (table[card.code]) {
            actions.add(key);
          }
        }
      }
    }

    timeEnd("select_card_list_properties");

    return {
      actions,
      cardTypes,
      cost,
      encounterSets,
      factions,
      health,
      illustrators,
      investigators,
      levels,
      packs,
      sanity,
      skills,
      traits,
      types,
    };
  },
);

/**
 * Actions
 */

export const selectActionMapper = createSelector(
  selectLocaleSortingCollator,
  (_) => {
    return (code: string) => ({ code, name: i18n.t(`common.actions.${code}`) });
  },
);

export const selectActionOptions = createSelector(
  selectListFilterProperties,
  selectLocaleSortingCollator,
  selectActionMapper,
  ({ actions }, collator, mapper) => {
    return Array.from(actions)
      .map(mapper)
      .sort((a, b) => collator.compare(a.name, b.name));
  },
);

/**
 * Card Tags
 */

type CardTagFilterOption = {
  code: string;
  name: string;
};

export const selectCardTagMapper = createSelector(
  selectLocaleSortingCollator,
  (_) => {
    return (code: string): CardTagFilterOption => {
      if (code === CARD_TAG_FAVORITE_ID) {
        return { code, name: i18n.t("card_tags.favorite") };
      }

      return {
        code,
        name: getCardTagNameFromFilterCode(code) ?? code,
      };
    };
  },
);

export const selectCardTagOptions = createSelector(
  selectMetadata,
  selectLookupTables,
  selectBaseListCards,
  (state: StoreState) => state.cardTags,
  (_: StoreState, resolvedDeck: ResolvedDeck | undefined) => resolvedDeck,
  selectLocaleSortingCollator,
  selectCardTagMapper,
  (
    metadata,
    lookupTables,
    baseFilterResult,
    cardTags,
    resolvedDeck,
    collator,
    mapper,
  ) => {
    const tagNames = new Map<string, string>();
    let hasFavorite = false;

    for (const card of baseFilterResult?.filteredCards ?? []) {
      const canonicalCode = resolveCardTagCardCode(
        metadata,
        lookupTables.relations.fronts,
        card.code,
      );

      if (cardTags.favorites?.[canonicalCode]) {
        hasFavorite = true;
      }

      const assignedTagNames = mergeCardTagNames(
        resolvedDeck?.deckCardTags[canonicalCode],
        cardTags.cardTags[canonicalCode],
      );

      for (const tagName of assignedTagNames) {
        const normalizedName = normalizeCardTagName(tagName);

        if (!tagNames.has(normalizedName)) {
          tagNames.set(normalizedName, tagName);
        }
      }
    }

    const options = Array.from(tagNames.values())
      .map((tagName) => getCardTagFilterCode(tagName))
      .map(mapper)
      .sort((a, b) => collator.compare(a.name, b.name));

    if (hasFavorite) {
      options.unshift(mapper(CARD_TAG_FAVORITE_ID));
    }

    return options;
  },
);

/**
 * Asset
 */

export const selectUsesMapper = createSelector(
  selectLocaleSortingCollator,
  (_) => {
    return (code: string) => {
      const displayStr = i18n.exists(`common.uses.${code}`)
        ? i18n.t(`common.uses.${code}`)
        : capitalize(code);
      return { code, name: displayStr };
    };
  },
);

export const selectSlotsMapper = createSelector(
  selectLocaleSortingCollator,
  (_) => {
    return (code: string) => {
      const displayStr =
        code === NO_SLOT_STRING
          ? i18n.t("common.slot.none")
          : i18n.t(`common.slot.${code.toLowerCase()}`);
      return { code, name: displayStr };
    };
  },
);

export const selectAssetOptions = createSelector(
  selectLookupTables,
  selectLocaleSortingCollator,
  selectListFilterProperties,
  (lookupTables, collator, filterProps) => {
    const uses = Object.keys(lookupTables.uses)
      .map((code) => ({
        code,
        name: i18n.exists(`common.uses.${code}`)
          ? i18n.t(`common.uses.${code}`)
          : capitalize(code),
      }))
      .sort((a, b) => collator.compare(a.name, b.name));

    const skillBoosts = SKILL_KEYS.filter((x) => x !== "wild");

    uses.sort((a, b) => a.name.localeCompare(b.name));

    return {
      health: filterProps.health,
      sanity: filterProps.sanity,
      uses,
      slots: [
        { code: NO_SLOT_STRING, name: i18n.t("common.slot.none") },
        ...ASSET_SLOT_ORDER.map((code) => ({
          code,
          name: i18n.t(`common.slot.${code.toLowerCase()}`),
        })),
      ],
      skillBoosts,
    };
  },
);

/**
 * Cost
 */

export function costToString(cost: number) {
  if (cost === -1) return i18n.t("filters.cost.nocost");
  return cost.toString();
}

export const selectCostMinMax = createSelector(
  selectListFilterProperties,
  ({ cost }) => cost,
);

/**
 * Encounter Set
 */
function sortedEncounterSets(metadata: Metadata, collator: Intl.Collator) {
  const encounterSets = Object.values(metadata.encounterSets);

  const byEncounterSet = sortByEncounterSet(metadata, collator);
  encounterSets.sort((a, b) => byEncounterSet(a.pack_code, b.pack_code));

  return encounterSets;
}

export const selectEncounterSetMapper = createSelector(
  selectMetadata,
  (metadata) => {
    return (code: string) => metadata.encounterSets[code];
  },
);

export const selectEncounterSetOptions = createSelector(
  selectMetadata,
  selectLocaleSortingCollator,
  selectListFilterProperties,
  (metadata, collator, listFilterProperties) =>
    sortedEncounterSets(metadata, collator).filter((set) =>
      listFilterProperties.encounterSets.has(set.code),
    ),
);

/**
 * Factions
 */

export const selectFactionOptions = createSelector(
  selectListFilterProperties,
  selectMetadata,
  ({ factions }, metadata) => {
    return Object.values(metadata.factions)
      .filter((f) => factions.has(f.code))
      .sort(
        (a, b) =>
          FACTION_ORDER.indexOf(a.code as FactionName) -
          FACTION_ORDER.indexOf(b.code as FactionName),
      );
  },
);

/**
 * Health
 */

export const selectHealthMinMax = createSelector(
  selectListFilterProperties,
  ({ health }) => health,
);

/**
 * Illustrator
 */

export const selectIllustratorOptions = createSelector(
  selectListFilterProperties,
  selectLocaleSortingCollator,
  (properties, collator) => {
    return Array.from(properties.illustrators)
      .map((code) => ({ code }))
      .sort((a, b) => collator.compare(a.code, b.code));
  },
);

/**
 * Investigator
 */

export const selectInvestigatorOptions = createSelector(
  selectListFilterProperties,
  selectMetadata,
  selectLocaleSortingCollator,
  (listFilterProperties, metadata, collator) => {
    const investigators = Array.from(listFilterProperties.investigators).reduce<
      Card[]
    >((acc, code) => {
      const card = metadata.cards[code];

      if (card && !card.duplicate_of_code && filterPlayerCards(card)) {
        acc.push(card);
      }

      return acc;
    }, []);

    investigators.sort(sortByName(collator));

    return [
      { label: "Any investigator", value: "" },
      ...investigators.map((card) => ({
        label: displayAttribute(card, "name"),
        value: card.code,
      })),
    ];
  },
);

/**
 * Investigator Card Access
 */

export const selectCardOptions = createSelector(
  selectMetadata,
  (state: StoreState) =>
    Object.values(selectActiveList(state)?.filterValues ?? {}).find(
      isFanMadeContentFilterObject,
    )?.value ?? "all",
  selectLocaleSortingCollator,
  (metadata, contentType, collator) => {
    const sortFn = makeSortFunction(["name", "level"], metadata, collator);

    return Object.values(metadata.cards)
      .filter((card) => {
        if (contentType === "official" && !official(card)) return false;
        if (contentType === "fan-made" && official(card)) return false;

        return (
          !filterEncounterCards(card) &&
          filterMythosCards(card) &&
          filterDuplicates(card) &&
          filterBacksides(card) &&
          card.type_code !== "investigator" &&
          !card.subtype_code
        );
      })
      .sort(sortFn);
  },
);

/**
 * Investigator Skill Icons
 */

export const selectSkillIconsMinMax = createSelector(
  selectListFilterProperties,
  ({ skills }) => skills,
);

/**
 * Level
 */

export function levelToString(value: number) {
  if (value === -1) return i18n.t("filters.level.no_level");
  return value.toString();
}

/**
 * Packs
 */

export type CycleWithPacks = Cycle & {
  packs: Pack[];
  reprintPacks: Pack[];
};

export const selectCyclesAndPacks = createSelector(
  selectMetadata,
  selectLookupTables,
  (state: StoreState) => state.settings,
  (state: StoreState) => state.fanMadeData.projects,
  (metadata, lookupTables, settings, fanMadeProjects) => {
    const cycles = Object.entries(lookupTables.packsByCycle).reduce(
      (acc, [cycleCode, packTable]) => {
        const cycle = metadata.cycles[cycleCode];

        // filter cycles that are only present in fan-made content cache
        if (cycle.official === false && !fanMadeProjects?.[cycle.code]) {
          return acc;
        }

        const packs: Pack[] = [];
        const reprintPacks: Pack[] = [];

        for (const code of Object.keys(packTable)) {
          const pack = metadata.packs[code];
          (pack.reprint_type ? reprintPacks : packs).push(pack);
        }

        reprintPacks.sort((a, b) => a.position - b.position);
        packs.sort((a, b) => a.position - b.position);

        const canShowCycle =
          settings.showPreviews ||
          packs.some(
            (pack) =>
              !pack.date_release || new Date(pack.date_release) <= new Date(),
          );

        if (canShowCycle) {
          acc.push({ ...cycle, packs, reprintPacks });
        }

        return acc;
      },
      [] as CycleWithPacks[],
    );

    cycles.sort((a, b) => a.position - b.position);

    return cycles;
  },
);

export function groupCyclesByChapter(
  cycles: CycleWithPacks[],
): [string, CycleWithPacks[]][] {
  const byChapter = cycles.reduce(
    (acc, cycle) => {
      const packsByChapter = cycle.packs.reduce<Record<number, Pack[]>>(
        (chapterAcc, pack) => {
          const chapter = inferChapterNumber(pack);
          chapterAcc[chapter] ??= [];
          chapterAcc[chapter].push(pack);
          return chapterAcc;
        },
        {},
      );

      for (const [chapterStr, packs] of Object.entries(packsByChapter)) {
        const chapter = Number.parseInt(chapterStr, 10);
        acc[chapter] ??= [];
        if (!isEmpty(packs)) {
          acc[chapter].push({ ...cycle, packs });
        }
      }
      return acc;
    },
    {} as Record<number, CycleWithPacks[]>,
  );

  return Object.entries(byChapter).sort((a, b) => +b[0] - +a[0]);
}

export const selectCampaignCycles = createSelector(
  selectCyclesAndPacks,
  (cycles) =>
    cycles.filter(
      (cycle) =>
        official(cycle) &&
        (cycle.code.includes("core") ||
          !CYCLES_WITH_STANDALONE_PACKS.includes(cycle.code)),
    ),
);

export const selectCollectionEnvironmentPackCodes = createSelector(
  selectCampaignCycles,
  (state: StoreState) => state.settings.collection,
  (cycles, collection) => {
    const ignored = new Set(
      cycles.flatMap((cycle) =>
        cycle.reprintPacks
          .filter((pack) => pack.reprint_type === "campaign")
          .map((pack) => pack.code),
      ),
    );

    return Object.keys(collection).filter(
      (code) => collection[code] > 0 && !ignored.has(code),
    );
  },
);

export const selectCycleMapper = createSelector(selectMetadata, (metadata) => {
  return (code: string) => metadata.cycles[code];
});

export const selectCycleOptions = createSelector(
  selectCyclesAndPacks,
  (cycles) => cycles,
);

const selectCycleChanges = createSelector(
  selectMetadata,
  (_: StoreState, value: MultiselectFilter) => value,
  (metadata, value) => {
    return value
      .map((id) => displayPackName(metadata.cycles[id]))
      .join(` ${i18n.t("common.or")} `);
  },
);

export const selectPackMapper = createSelector(selectMetadata, (metadata) => {
  return (code: string) => metadata.packs[code];
});

export const selectPackOptions = createSelector(
  selectListFilterProperties,
  selectCyclesAndPacks,
  (listFilterProperties, cycles) => {
    return cycles.reduce((acc, cycle) => {
      if (cycle.reprintPacks.length && cycle.code !== "core") {
        acc.push(
          ...cycle.reprintPacks.filter((p) =>
            listFilterProperties.packs.has(p.code),
          ),
        );
      } else if (
        official(cycle) &&
        cycle.packs.length === 2 &&
        cycle.position <= 11
      ) {
        acc.push(
          ...cycle.packs.filter((p) => listFilterProperties.packs.has(p.code)),
        );
      } else {
        acc.push(
          ...[...cycle.packs, ...cycle.reprintPacks].filter((p) =>
            listFilterProperties.packs.has(p.code),
          ),
        );
      }

      return acc;
    }, [] as Pack[]);
  },
);

function newFormatPlayerPack(pack: Pack) {
  return pack.code.endsWith("p");
}

export const selectLimitedPoolPackOptions = createSelector(
  selectCyclesAndPacks,
  (state: StoreState) => state.fanMadeData.projects,
  (_: StoreState, filter?: (cycle: Cycle) => boolean) => filter,
  (cycles, fanMadeProjects, filter) => {
    return cycles.flatMap((cycle) => {
      if (filter && !filter(cycle)) {
        return [];
      }

      // Fan-made content
      if (!official(cycle)) {
        if (!fanMadeProjects?.[cycle.code]) return [];
        return cycle.packs;
      }

      // Non-deckbuilding
      if (
        ![...cycle.packs, ...cycle.reprintPacks].some(isDeckbuildingPoolPack)
      ) {
        return [];
      }

      // Core set
      if (cycle.code === "core") {
        return [...cycle.reprintPacks, ...cycle.packs];
      }

      // Reprinted new format
      if (cycle.reprintPacks.length) {
        return cycle.reprintPacks.filter(newFormatPlayerPack);
      }

      // New format
      if (cycle.packs.length === 2 && cycle.position <= 11) {
        return cycle.packs.filter(newFormatPlayerPack);
      }

      return cycle.packs;
    });
  },
);

export const selectLimitedPoolPacks = createSelector(
  selectMetadata,
  (_: StoreState, pool: string[] | undefined) => pool,
  (metadata, pool) => resolveLimitedPoolPacks(metadata, pool),
);

/**
 * Properties
 */

export const selectPropertyOptions = createSelector(
  selectActiveList,
  selectLocaleSortingCollator, // HACK: trigger re-evaluation on locale change
  (list) => {
    if (!list) return [];
    const t = i18n.t;
    return [
      { key: "bonded", label: t("common.decks.bondedSlots_short") },
      { key: "customizable", label: t("common.customizable") },
      { key: "exile", label: t("common.exile") },
      { key: "exceptional", label: t("common.exceptional") },
      { key: "fast", label: t("common.fast") },
      {
        key: "healsDamage",
        label: t("filters.properties.heals_damage"),
      },
      {
        key: "healsHorror",
        label: t("filters.properties.heals_horror"),
      },
      {
        key: "multiClass",
        label: t("common.factions.multiclass"),
      },
      { key: "myriad", label: t("common.myriad") },
      { key: "permanent", label: t("common.permanent") },
      { key: "seal", label: t("common.seal") },
      { key: "specialist", label: t("common.specialist") },
      { key: "succeedBy", label: t("filters.properties.succeed_by") },
      {
        key: "unique",
        label: t("common.unique"),
      },
      { key: "victory", label: t("common.victory") },
    ].filter((p) => list.display.properties?.includes(p.key));
  },
);

/**
 * Sanity
 */

export const selectSanityMinMax = createSelector(
  selectListFilterProperties,
  ({ sanity }) => sanity,
);

/**
 * Search
 */

export const selectActiveListSearch = createSelector(
  selectActiveList,
  (list) => list?.search,
);

export const selectResolvedCardById = createSelector(
  selectMetadata,
  selectLookupTables,
  selectLocaleSortingCollator,
  (_: StoreState, code: string) => code,
  (_: StoreState, __: string, resolvedDeck?: ResolvedDeck) => resolvedDeck,
  (state: StoreState, __: string, resolvedDeck?: ResolvedDeck) =>
    selectCanonicalTabooSetId(state, resolvedDeck),
  (metadata, lookupTables, collator, code, resolvedDeck, tabooSetId) => {
    return resolveCardWithRelations(
      { metadata, lookupTables },
      collator,
      code,
      tabooSetId,
      resolvedDeck?.customizations,
      true,
    );
  },
);

/**
 * Subtype
 */

function subtypeLabels() {
  return {
    none: i18n.t("common.subtype.none"),
    weakness: i18n.t("common.subtype.weakness"),
    basicweakness: i18n.t("common.subtype.basicweakness"),
  } as Record<string, string>;
}

export function selectSubtypeOptions() {
  const labels = subtypeLabels();
  return [
    { code: "none", name: labels["none"] },
    { code: "weakness", name: labels["weakness"] },
    { code: "basicweakness", name: labels["basicweakness"] },
  ];
}

/**
 * Taboo Set
 */

export const selectTabooSetOptions = createSelector(
  selectMetadata,
  selectLocaleSortingCollator,
  (metadata, collator) => {
    const sets = Object.values(metadata.tabooSets);
    sets.sort((a, b) => collator.compare(b.date, a.date));
    return sets;
  },
);

/**
 * Trait
 */

export const selectTraitOptions = createSelector(
  selectListFilterProperties,
  selectTraitMapper,
  selectLocaleSortingCollator,
  ({ traits }, traitMapper, collator) => {
    return Array.from(traits)
      .map(traitMapper)
      .sort((a, b) => collator.compare(a.name, b.name));
  },
);

/**
 * Type
 */

export const selectTypeMapper = createSelector(
  selectMetadata,
  selectLocaleSortingCollator,
  (metadata, _) => {
    return (code: string) => {
      return {
        ...metadata.types[code],
        name: i18n.t(`common.type.${code}`),
      };
    };
  },
);

export const selectTypeOptions = createSelector(
  selectListFilterProperties,
  selectLocaleSortingCollator,
  selectTypeMapper,
  ({ types }, collator, mapper) => {
    return Array.from(types)
      .map(mapper)
      .sort((a, b) => collator.compare(a.name, b.name));
  },
);

/**
 * Upgrades
 */

export type AvailableUpgrades = {
  upgrades: Record<string, Card[]>;
  shrewdAnalysisPresent: boolean;
};

export const selectAvailableUpgrades = createSelector(
  (state: StoreState, deck: ResolvedDeck, target: "slots" | "extraSlots") =>
    selectDeckInvestigatorFilter(
      state,
      selectListCardConstraints(state, deck, target),
    ),
  selectMetadata,
  selectLookupTables,
  selectRelationsContentFilter,
  (_: StoreState, deck: ResolvedDeck) => deck,
  (_: StoreState, __: ResolvedDeck, target: "slots" | "extraSlots") => target,
  (accessFilter, metadata, lookupTables, contentFilter, deck, target) => {
    const availableUpgrades: AvailableUpgrades = {
      upgrades: {},
      shrewdAnalysisPresent: false,
    };

    if (!deck.previous_deck) return availableUpgrades;

    const cards = Object.values(deck.cards[target] ?? {});
    if (isEmpty(cards)) return availableUpgrades;

    for (const { card } of cards) {
      if (card.code === SPECIAL_CARD_CODES.SHREWD_ANALYSIS) {
        availableUpgrades.shrewdAnalysisPresent = true;
        continue;
      }

      const versions = lookupTables.relations.level[card.code];
      if (!versions) continue;

      const upgrades = Object.keys(versions).reduce((acc, code) => {
        const version = metadata.cards[code];

        const isUpgrade = version?.xp && version.xp > (card.xp ?? 0);
        if (!isUpgrade) return acc;

        if (!contentFilter(version)) return acc;

        const hasAccess = accessFilter?.(version);
        if (!hasAccess) return acc;

        acc.push(version);
        return acc;
      }, [] as Card[]);

      upgrades.sort((a, b) => {
        const aIsDuplicate = Boolean(a.duplicate_of_code);
        const bIsDuplicate = Boolean(b.duplicate_of_code);
        if (aIsDuplicate !== bIsDuplicate) {
          return aIsDuplicate ? 1 : -1;
        }

        return (a.xp ?? 0) - (b.xp ?? 0);
      });

      for (const upgrade of upgrades) {
        const isNotDuplicated =
          !availableUpgrades.upgrades[card.code] ||
          availableUpgrades.upgrades[card.code].every(
            (c) =>
              c.xp !== upgrade.xp ||
              c.faction_code !== upgrade.faction_code ||
              c.faction2_code !== upgrade.faction2_code ||
              c.faction3_code !== upgrade.faction3_code ||
              displayAttribute(c, "subname") !==
                displayAttribute(upgrade, "subname"),
          );
        if (!isNotDuplicated) continue;

        availableUpgrades.upgrades[card.code] ??= [];
        availableUpgrades.upgrades[card.code].push(upgrade);
      }
    }

    return availableUpgrades;
  },
);

export function selectResolvedUpgrades(
  state: StoreState,
  availableUpgrades: AvailableUpgrades,
  deck: ResolvedDeck,
  card: Card,
) {
  return availableUpgrades.upgrades[card.code]
    .sort((a, b) => (a?.xp ?? 0) - (b?.xp ?? 0))
    .map((upgrade) => selectResolvedCardById(state, upgrade.code, deck));
}

/**
 * Filter changes
 */

function formatHealthChanges(value: [number, number] | undefined, key: string) {
  if (!value) return "";
  let s = `${value[0]}`;
  if (value[1] !== value[0]) s = `${s}-${value[1]}`;
  return `${key}: ${s}`;
}

function selectAssetChanges(value: AssetFilter) {
  const t = i18n.t;

  const slot = value.slots.reduce((acc, key) => {
    return !acc
      ? `${t("filters.slot.title")}: ${key}`
      : `${acc} ${t("common.or")} ${key}`;
  }, "");

  const uses = value.uses.reduce((acc, key) => {
    const displayStr = i18n.exists(`common.uses.${key}`)
      ? t(`common.uses.${key}`)
      : capitalize(key);

    return !acc
      ? `${t("filters.uses.title")}: ${displayStr}`
      : `${acc} ${t("common.or")} ${displayStr}`;
  }, "");

  const skillBoosts = value.skillBoosts.reduce((acc, key) => {
    const displayStr = t(`common.skill.${key}`);

    return !acc
      ? `${t("filters.skill_boost.title")}: ${displayStr}`
      : `${acc} ${t("common.or")} ${displayStr}`;
  }, "");

  const healthFilter = formatHealthChanges(
    value.health,
    t("filters.health.title"),
  );

  const sanityFilter = formatHealthChanges(
    value.sanity,
    t("filters.sanity.title"),
  );

  return [slot, uses, skillBoosts, sanityFilter, healthFilter]
    .filter((x) => x)
    .join(", ");
}

const selectActionChanges = (value: MultiselectFilter) => {
  if (!value.length) return "";
  return value.map((code) => i18n.t(`common.actions.${code}`)).join(", ");
};

const selectCardTagChanges = createSelector(
  selectCardTagMapper,
  (_: StoreState, value: MultiselectFilter) => value,
  (mapper, value) => {
    if (!value.length) return "";
    return value
      .map((code) => mapper(code).name)
      .join(` ${i18n.t("common.or")} `);
  },
);

function selectCostChanges(value: CostFilter) {
  if (!value.range) return "";

  const min = costToString(value.range[0]);

  let s = min;
  if (value.range[1] !== value.range[0])
    s = `${s}-${costToString(value.range[1])}`;
  if (value.even) s = `${s}, even`;
  if (value.odd) s = `${s}, odd`;
  if (value.x) s = `${s}, X`;

  return s;
}

const selectEncounterSetChanges = createSelector(
  (_: StoreState, value: MultiselectFilter) => value,
  selectMetadata,
  (value, metadata) => {
    return value
      .map((id) => displayPackName(metadata.encounterSets[id]))
      .join(` ${i18n.t("common.or")} `);
  },
);

function selectFactionChanges(value: MultiselectFilter) {
  if (!value.length) return "";

  const factions = value
    .filter((code) => code !== "multiclass")
    .map((code) => i18n.t(`common.factions.${code}`))
    .join(` ${i18n.t("common.or")} `);

  if (!value.includes("multiclass")) return factions;

  const multiclass = i18n.t("common.factions.multiclass");
  return factions
    ? `${factions} ${i18n.t("filters.and")} ${multiclass}`
    : multiclass;
}

function selectFanMadeContentChanges(value: FanMadeContentFilter) {
  const t = i18n.t;
  return value === "all"
    ? ""
    : value === "official"
      ? t("filters.fan_made_content.official")
      : t("filters.fan_made_content.fan_made");
}

function selectLimitedAccessChanges(value: LimitedAccessFilter) {
  const hidden = Object.entries(value)
    .filter(([, shown]) => !shown)
    .map(([key]) => formatLimitedAccessLabel(key));

  if (!hidden.length) return "";

  return i18n.t("filters.limited_access.hidden", {
    options: hidden.join(", "),
  });
}

function selectHealthChanges(value: [number, number] | undefined) {
  return formatHealthChanges(value, i18n.t("filters.health.title"));
}

function selectIllustratorChanges(value: MultiselectFilter) {
  const count = value.length;
  if (!count) return "";
  return value.join(` ${i18n.t("common.or")} `);
}

function selectInvestigatorCardAccessChanges(value: MultiselectFilter) {
  const count = value.length;
  if (!count) return "";
  return `${count} ${i18n.t("common.card", { count })}`;
}

const selectInvestigatorChanges = createSelector(
  (_: StoreState, value: SelectFilter) => value,
  selectMetadata,
  (value, metadata) => {
    if (!value) return "";
    const card = metadata.cards[value];
    return card
      ? `${card.parallel ? "|| " : ""}${displayAttribute(card, "name")}`
      : value.toString();
  },
);

function selectInvestigatorSkillIconsChanges(value?: InvestigatorSkillsFilter) {
  if (!value) return "";

  return Object.entries(value).reduce((acc, [key, val]) => {
    if (!val) return acc;

    const skillStr = i18n.t(`common.skill.${key}`);
    const s = `${val[0]}-${val[1]} ${skillStr}`;

    return acc ? `${acc} ${i18n.t("filters.and")} ${s}` : s;
  }, "");
}

function selectLevelChanges(value: LevelFilter) {
  if (!value.range) return undefined;

  const min = levelToString(value.range[0]);

  let str = min;
  if (value.range[1] !== value.range[0]) {
    const max = levelToString(value.range[1]);
    str = `${str}-${max}`;
  }

  return str;
}

function selectOwnershipChanges(value: OwnershipFilter) {
  const t = i18n.t;
  return value === "all"
    ? ""
    : value === "owned"
      ? t("filters.ownership.owned")
      : t("filters.ownership.unowned");
}

const selectPackChanges = createSelector(
  selectMetadata,
  (_: StoreState, value: MultiselectFilter) => value,
  (metadata, value) => {
    if (!value) return "";

    return resolveLimitedPoolPacks(metadata, value)
      .map((pack) => displayPackName(pack))
      .join(` ${i18n.t("common.or")} `);
  },
);

function selectPropertiesChanges(state: StoreState, value: PropertiesFilter) {
  const propertyOptions = selectPropertyOptions(state);

  return Object.entries(value).reduce((acc, [key, filterValue]) => {
    if (!filterValue) return acc;
    const displayStr = propertyOptions.find((x) => x.key === key)?.label ?? key;
    return !acc ? displayStr : `${acc} ${i18n.t("filters.and")} ${displayStr}`;
  }, "");
}

function selectSanityChanges(value: [number, number] | undefined) {
  return formatHealthChanges(value, "Sanity");
}

function selectSkillIconsChanges(value: SkillIconsFilter) {
  return Object.entries(value).reduce((acc, [key, val]) => {
    if (!val) return acc;

    const displayStr =
      key === "any"
        ? i18n.t("filters.skill_icons.any")
        : i18n.t(`common.skill.${key}`);

    const s = `${val}+ ${displayStr}`;

    return acc ? `${acc} ${i18n.t("filters.and")} ${s}` : s;
  }, "");
}

function selectSubtypeChanges(value: SubtypeFilter) {
  const options = Object.entries(value);
  const enabled = options.filter(([, value]) => !!value);
  if (enabled.length === options.length) return "";

  const labels = subtypeLabels();
  if (enabled.length === 0) return labels["none"];

  return enabled.map(([key]) => labels[key]).join(` ${i18n.t("common.or")} `);
}

const selectTabooSetChanges = createSelector(
  (_: StoreState, value: SelectFilter) => value,
  selectMetadata,
  (value, metadata) => {
    if (!value) return "";
    const set = metadata.tabooSets[value];
    return set ? formatTabooSet(set) : value.toString();
  },
);

function selectTraitChanges(value: MultiselectFilter) {
  if (!value.length) return "";

  return value
    .map((code) => {
      const key = `common.traits.${code}`;
      return i18n.exists(key) ? i18n.t(key) : code;
    })
    .join(` ${i18n.t("common.or")} `);
}

function selectTypeChanges(value: MultiselectFilter) {
  if (!value.length) return "";
  return value
    .map((code) => i18n.t(`common.type.${code}`))
    .join(` ${i18n.t("common.or")} `);
}

export function selectFilterChanges<T extends keyof FilterMapping>(
  state: StoreState,
  type: T,
  value: FilterMapping[T],
) {
  switch (type) {
    case "action": {
      return selectActionChanges(value as MultiselectFilter);
    }

    case "asset": {
      return selectAssetChanges(value as AssetFilter);
    }

    case "card_tags": {
      return selectCardTagChanges(state, value as MultiselectFilter);
    }

    case "cost": {
      return selectCostChanges(value as CostFilter);
    }

    case "cycle": {
      return selectCycleChanges(state, value as MultiselectFilter);
    }

    case "encounter_set": {
      return selectEncounterSetChanges(state, value as MultiselectFilter);
    }

    case "faction": {
      return selectFactionChanges(value as MultiselectFilter);
    }

    case "fan_made_content": {
      return selectFanMadeContentChanges(value as FanMadeContentFilter);
    }

    case "health": {
      return selectHealthChanges(value as HealthFilter);
    }

    case "illustrator": {
      return selectIllustratorChanges(value as MultiselectFilter);
    }

    case "investigator": {
      return selectInvestigatorChanges(state, value as SelectFilter);
    }

    case "investigator_card_access": {
      return selectInvestigatorCardAccessChanges(value as MultiselectFilter);
    }

    case "investigator_skills": {
      return selectInvestigatorSkillIconsChanges(
        value as InvestigatorSkillsFilter,
      );
    }

    case "level": {
      return selectLevelChanges(value as LevelFilter);
    }

    case "limited_access": {
      return selectLimitedAccessChanges(value as LimitedAccessFilter);
    }

    case "ownership": {
      return selectOwnershipChanges(value as OwnershipFilter);
    }

    case "pack": {
      return selectPackChanges(state, value as MultiselectFilter);
    }

    case "properties": {
      return selectPropertiesChanges(state, value as PropertiesFilter);
    }

    case "sanity": {
      return selectSanityChanges(value as SanityFilter);
    }

    case "skill_icons": {
      return selectSkillIconsChanges(value as SkillIconsFilter);
    }

    case "subtype": {
      return selectSubtypeChanges(value as SubtypeFilter);
    }

    case "taboo_set": {
      return selectTabooSetChanges(state, value as SelectFilter);
    }

    case "trait": {
      return selectTraitChanges(value as MultiselectFilter);
    }

    case "type": {
      return selectTypeChanges(value as MultiselectFilter);
    }
  }
}

type FilterChange = {
  type: keyof FilterMapping | "search";
  change: string;
};

export const selectActiveListChanges = createSelector(
  (state: StoreState) => state,
  (state) => {
    const list = selectActiveList(state);
    if (!list) return [];

    const changes = list.filters.reduce((acc, type, id) => {
      const filter = list.filterValues[id];
      if (!filter) return acc;

      const change = selectFilterChanges(state, type, filter.value);
      if (change) acc.push({ type, change });

      return acc;
    }, [] as FilterChange[]);

    if (list.search.value) {
      changes.push({
        type: "search",
        change: list.search.value,
      });
    }

    return changes;
  },
);
