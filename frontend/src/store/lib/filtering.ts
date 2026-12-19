import {
  type AttributeFilter,
  CARD_TAG_FAVORITE_ID,
  type Card,
  type CardTagsState,
  type Collection,
  cardLevel,
  type DeckOption,
  normalizeCardTagName,
  realCardLevel,
  type SealedDeckResponse,
  SKILL_KEYS,
  type SkillKey,
  SPECIAL_CARD_CODES,
} from "@arkham-build/shared";
import {
  cardLimit,
  cardUses,
  isSpecialist,
  official,
  splitMultiValue,
} from "@/utils/card-utils";
import {
  NO_SLOT_STRING,
  REGEX_BONDED,
  TAG_REGEX_FALLBACKS,
} from "@/utils/constants";
import { resolveLimitedPoolPacks } from "@/utils/environments";
import type { Filter } from "@/utils/fp";
import { and, not, notUnless, or } from "@/utils/fp";
import { isEmpty } from "@/utils/is-empty";
import { range } from "@/utils/range";
import { lookupTaboo } from "./taboo-inheritance";
import type {
  AssetFilter,
  CostFilter,
  FilterMapping,
  InvestigatorSkillsFilter,
  LevelFilter,
  LimitedAccessFilter,
  List,
  MultiselectFilter,
  PropertiesFilter,
  SkillIconsFilter,
  SubtypeFilter,
} from "../slices/lists.types";
import type { Metadata } from "../slices/metadata.types";
import type { Interpreter } from "./buildql/interpreter";
import { parse } from "./buildql/parser";
import { type CardOwnershipOptions, ownedCardCount } from "./card-ownership";
import {
  getCardTagNameFromFilterCode,
  resolveCardTagCardCode,
} from "./card-tags";
import { isDeckOptionShown, isUnlimitedAccessShown } from "./limited-access";
import type { LookupTables } from "./lookup-tables.types";
import type { ResolvedDeck, Selections } from "./types";
import { isOptionSelect } from "./types";

/**
 * Misc.
 */

export function filterDuplicates(card: Card) {
  return (
    (!card.hidden || card.code === SPECIAL_CARD_CODES.RANDOM_BASIC_WEAKNESS) && // filter hidden cards (usually backsides)
    !card.alt_art_investigator && // filter novellas && parallel investigators
    !card.duplicate_of_code // filter revised_code.
  );
}

export function filterAlternates(card: Card) {
  return filterDuplicates(card) || !!card.parallel;
}

export function filterEncounterCards(card: Card) {
  return !!card.encounter_code; // filter out encounter cards (story player cards).
}

export function filterPlayerCards(card: Card) {
  return !card.encounter_code || isRewardCard(card);
}

// Reward cards are encounter cards with level >= 0.
export function isRewardCard(card: Card) {
  return !!card.encounter_code && card.xp != null;
}

// needs to filter out some bad data that would otherwise end up in player cards (i.e. 04325).
export function filterMythosCards(card: Card) {
  return card.faction_code !== "mythos";
}

export function filterBacksides(card: Card) {
  return !card.hidden || card.code === SPECIAL_CARD_CODES.RANDOM_BASIC_WEAKNESS;
}

export function filterPreviews(card: Card) {
  return !!card.preview;
}

export function filterOfficial(card: Card) {
  return official(card);
}

/**
 * Actions
 */

export function filterActions(
  filterState: MultiselectFilter,
  actionTable: LookupTables["actions"],
) {
  const filters: Filter[] = [];

  for (const key of filterState) {
    filters.push((c: Card) => !!actionTable[key][c.code]);
  }

  return or(filters);
}

/**
 * Asset
 */

function filterUses(uses: string) {
  return (card: Card) => cardUses(card) === uses;
}

function filterSkillBoost(
  skillBoost: string,
  skillBoostsTable: LookupTables["skillBoosts"],
) {
  return (card: Card) => !!skillBoostsTable[skillBoost]?.[card.code];
}

function filterSlots(slot: string) {
  return (card: Card) => {
    return slot === NO_SLOT_STRING
      ? card.type_code === "asset" && !card.real_slot
      : !!card.real_slot?.includes(slot);
  };
}

export function filterHealthProp(
  minMax: [number, number],
  healthX: boolean,
  key: "health" | "sanity",
) {
  return (card: Card) => {
    if ((card.health ?? 0) <= -2) return healthX;
    const health = card[key] ?? 0;
    return health >= minMax[0] && health <= minMax[1];
  };
}

export function filterAssets(value: AssetFilter, lookupTables: LookupTables) {
  const filters: Filter[] = [];

  if (value.health) {
    filters.push(filterHealthProp(value.health, value.healthX, "health"));
  }

  if (value.sanity) {
    filters.push(filterHealthProp(value.sanity, value.healthX, "sanity"));
  }

  if (value.skillBoosts.length) {
    const skillBoostFilters: Filter[] = value.skillBoosts.map((key) =>
      filterSkillBoost(key, lookupTables.skillBoosts),
    );
    filters.push(or(skillBoostFilters));
  }

  if (value.uses.length) {
    const usesFilters: Filter[] = value.uses.map((key) => filterUses(key));
    filters.push(or(usesFilters));
  }

  if (value.slots.length) {
    const slotFilters: Filter[] = value.slots.map(filterSlots);
    filters.push(or(slotFilters));
  }

  return filters.length ? and(filters) : undefined;
}

/**
 * Attribute
 * This is a generic filter used for fan-made content
 */
export function filterAttribute(attributeFilter: AttributeFilter) {
  const { attribute, value, operator } = attributeFilter;
  const op = operator ?? "=";

  return (card: Card) => {
    const attr =
      // oxlint-disable-next-line typescript/no-explicit-any -- need to access dynamic properties.
      (card as any)[`real_${attribute}`] ?? (card as any)[attribute];

    switch (op) {
      case "=":
        if (value == null) {
          return attr == null;
        }

        return attr === value;
      case "!=":
        if (value == null) {
          return attr != null;
        }

        return attr !== value;
      default:
        return false;
    }
  };
}

/**
 * Card Tags
 */

export function filterCardTags(
  value: MultiselectFilter,
  cardTags: CardTagsState,
  metadata: Metadata,
  fronts: LookupTables["relations"]["fronts"],
  deck?: Pick<ResolvedDeck, "deckCardTags">,
) {
  if (!value.length) return undefined;

  const tagNames = new Set<string>();
  const includeFavorites = value.includes(CARD_TAG_FAVORITE_ID);

  for (const code of value) {
    const tagName = getCardTagNameFromFilterCode(code);
    if (tagName) tagNames.add(normalizeCardTagName(tagName));
  }

  return (card: Card) => {
    const canonicalCode = resolveCardTagCardCode(metadata, fronts, card.code);

    if (includeFavorites && cardTags.favorites?.[canonicalCode]) {
      return true;
    }

    const assignedTagNames = [
      ...(cardTags.cardTags[canonicalCode] ?? []),
      ...(deck?.deckCardTags[canonicalCode] ?? []),
    ];

    return assignedTagNames.some((tagName) =>
      tagNames.has(normalizeCardTagName(tagName)),
    );
  };
}

/**
 * Card Pool
 */

export function filterCardPool(
  value: MultiselectFilter | undefined,
  metadata: Metadata,
  lookupTables: LookupTables,
) {
  if (isEmpty(value)) return undefined;

  const [cards, rest] = partition(value, (key) => key.startsWith("card:"));

  const ors = [isRewardCard];

  const packFilter = filterPackCode(
    resolveLimitedPoolPacks(metadata, rest).map((p) => p.code),
    metadata,
    lookupTables,
  );

  if (packFilter) ors.push(packFilter);

  if (!isEmpty(cards)) {
    const codes = cards.map((key) => key.replace("card:", ""));
    ors.push((card: Card) => codes.includes(card.code));
    return or(ors);
  }

  return packFilter ? or(ors) : undefined;
}

function partition<T>(a: T[], predicate: (t: T) => boolean): [T[], T[]] {
  const truthy: T[] = [];
  const falsy: T[] = [];

  for (const item of a) {
    if (predicate(item)) {
      truthy.push(item);
    } else {
      falsy.push(item);
    }
  }

  return [truthy, falsy];
}

/**
 * Cost
 */

function filterEvenCost(card: Card) {
  return card.cost != null && card.cost % 2 === 0;
}

function filterOddCost(card: Card) {
  return card.cost != null && card.cost % 2 !== 0;
}

function filterXCost(card: Card) {
  return (card.cost ?? 0) <= -2;
}

function filterCardCost(value: [number, number]) {
  return (card: Card) => {
    const cost = card.cost == null ? -1 : card.cost;
    return cost >= value[0] && cost <= value[1];
  };
}

export function filterCost(filterState: CostFilter) {
  // apply level range if provided. `0-5` is assumed, null-costed cards are excluded.
  const filters = [];

  if (filterState.range) {
    filters.push(filterCardCost(filterState.range));
  }

  // apply even / odd filters
  const moduloFilters = [];

  if (filterState.even) moduloFilters.push(filterEvenCost);
  if (filterState.odd) moduloFilters.push(filterOddCost);

  filters.push(or(moduloFilters));

  const altCostFilters = [];

  if (filterState.x) altCostFilters.push(filterXCost);

  return or([...altCostFilters, and(filters)]);
}

/**
 * Cycle
 */

export function filterCycleCode(
  filterState: MultiselectFilter,
  metadata: Metadata,
) {
  if (isEmpty(filterState)) return undefined;

  return (card: Card) => {
    const pack = metadata.packs[card.pack_code];
    if (!pack) return false;
    return filterState.includes(pack.cycle_code);
  };
}

/**
 * Encounter Set
 */

export function filterEncounterCode(filterState: MultiselectFilter) {
  const filters: Filter[] = [];

  for (const key of filterState) {
    filters.push((c: Card) => c.encounter_code === key);
  }

  return or(filters);
}

/**
 * Factions
 */

function filterMulticlass(card: Card) {
  return !!card.faction2_code;
}

function filterFaction(faction: string) {
  return (card: Card) =>
    card.faction_code === faction ||
    (!!card.faction2_code && card.faction2_code === faction) ||
    (!!card.faction3_code && card.faction3_code === faction);
}

export function filterFactions(factions: string[]) {
  const ands: Filter[] = [];
  const ors: Filter[] = [];

  for (const faction of factions) {
    if (faction === "multiclass") {
      ands.push(filterMulticlass);
    } else {
      ors.push(filterFaction(faction));
    }
  }

  return and([or(ors), ...ands]);
}

/**
 * Level
 */

function filterExceptional(card: Card) {
  return !!card.exceptional;
}

function isLevelInRange(
  level: number | null | undefined,
  value: [number, number],
) {
  const filters = [];

  // convention: -1 means "null" (i.e. no level).
  if (value[0] === -1) {
    filters.push(level == null);
  }

  if (level != null && value[1] !== -1) {
    filters.push(level >= value[0] && level <= value[1]);
  }

  return filters.some((x) => x);
}

function checkLevelRange(value: [number, number], card: Card, filter?: Filter) {
  return range(value[0], Math.max(value[1], 1)).some(
    (level) =>
      isLevelInRange(level, value) &&
      filter?.({ ...card, xp: level, customization_xp: 0 }),
  );
}

type FilterCardLevelOptions = {
  checkEffectiveLevel?: boolean;
  customizable?: CustomizableFilterOptions;
  investigator?: Card;
  targetDeck?: "slots" | "extraSlots" | "both";
};

function filterCardLevel(
  value: [number, number] | undefined,
  buildQlInterpreter: Interpreter | undefined,
  lookupTables: LookupTables,
  options?: FilterCardLevelOptions,
) {
  return (card: Card) => {
    if (!value) return true;

    const level = cardLevel(card);

    // Special case: show chained cards at their effective level too
    if (options?.checkEffectiveLevel && card.taboo_xp !== 0) {
      const realLevel = realCardLevel(card);
      if (realLevel !== level && isLevelInRange(realLevel, value)) {
        return true;
      }
    }

    if (
      !card.customization_options ||
      options?.customizable?.level === "actual"
    ) {
      return isLevelInRange(level, value);
    }

    if (!options?.investigator) {
      return value[1] >= 0;
    }

    const filter = filterInvestigatorAccess(
      options.investigator,
      buildQlInterpreter,
      lookupTables,
      {
        customizable: {
          level: "actual",
          properties: "all",
        },
        targetDeck: options.targetDeck,
      },
    );

    return checkLevelRange(value, card, filter);
  };
}

type FilterLevelOpts = {
  checkEffectiveLevel?: boolean;
  investigator?: Card;
};

export function filterLevel(
  filterState: LevelFilter,
  buildQlInterpreter: Interpreter | undefined,
  lookupTables: LookupTables,
  opts?: FilterLevelOpts,
) {
  return filterCardLevel(filterState.range, buildQlInterpreter, lookupTables, {
    investigator: opts?.investigator,
    checkEffectiveLevel: opts?.checkEffectiveLevel,
    customizable: {
      level: "all",
      properties: "all",
    },
  });
}

/**
 * Ownership
 */

export function filterOwnership(options: CardOwnershipOptions) {
  return ownedCardCount(options) > 0;
}

/**
 * Pack Code
 */

export function filterPackCode(
  value: MultiselectFilter,
  metadata: Metadata,
  lookupTables: LookupTables,
) {
  if (isEmpty(value)) return undefined;

  const active = Object.values(value).some((x) => x);
  if (!active) return undefined;

  return (card: Card) =>
    value.some((val) => {
      if (card.pack_code === val) {
        return true;
      }

      const reprints = Object.keys(
        lookupTables.reprintPacksByPack[card.pack_code] ?? {},
      );

      return reprints.some((reprintCode) => {
        const reprint = metadata.packs[reprintCode];

        const typeMatches =
          !!(reprint.reprint_type === "campaign") === !!card.encounter_code;

        return typeMatches && value.includes(reprintCode);
      });
    });
}

/**
 * Illustrator
 */
export function filterIllustrator(filterState: MultiselectFilter) {
  const filters: Filter[] = [];

  for (const key of filterState) {
    filters.push(
      (c: Card) => c.illustrator === key || c.back_illustrator === key,
    );
  }

  return or(filters);
}

/**
 * Properties
 */

function filterBonded(card: Card) {
  const firstLine = card.real_text?.split("\n").at(0);
  return !!firstLine && REGEX_BONDED.test(firstLine);
}

function filterCustomizable(card: Card) {
  return !!card.customization_options;
}

function filterExile(card: Card) {
  return !!card.exile;
}

function filterFast(fastTable: LookupTables["properties"]["fast"]) {
  return (card: Card) => !!fastTable[card.code];
}

function filterUnique(card: Card) {
  return !!card.is_unique;
}

function filterVictory(card: Card) {
  return !!card.victory;
}

function filterSeal(card: Card) {
  return !!card.tags?.includes("se");
}

function filterPermanent(card: Card) {
  return !!card.permanent;
}

function filterSucceedBy(
  succeedByTable: LookupTables["properties"]["succeedBy"],
) {
  return (card: Card) => !!succeedByTable[card.code];
}

export function filterTag(tag: string, checkUnselectedCustomizations: boolean) {
  return (card: Card) => {
    if (!card.official) {
      return filterTagFallback(tag, checkUnselectedCustomizations)(card);
    }

    const hasTag = !!card.tags?.includes(tag);

    // XXX: McGlenn always wants to check of customizable cards (FiLP)
    if (
      tag === "fa" &&
      !!card.customization_options &&
      filterTagFallback(tag, checkUnselectedCustomizations)(card)
    ) {
      return true;
    }

    if (
      hasTag ||
      !checkUnselectedCustomizations ||
      !card.customization_options
    ) {
      return hasTag;
    }

    return !!card.customization_options?.some((o) => o.tags?.includes(tag));
  };
}

export function filterTagFallback(
  tag: string,
  checkUnselectedCustomizations: boolean,
) {
  return (card: Card) => {
    const fallback = TAG_REGEX_FALLBACKS[tag];
    if (!fallback) return false;

    const textMatches =
      !!card.real_text?.match(fallback) ||
      !!card.real_back_text?.match(fallback);

    if (
      textMatches ||
      !checkUnselectedCustomizations ||
      !card.customization_options
    ) {
      return textMatches;
    }

    return !!card.real_customization_text?.match(fallback);
  };
}

function filterHealsDamage(checkUnselectedCustomizations: boolean) {
  return filterTag("hd", checkUnselectedCustomizations);
}

function filterHealsHorror(checkUnselectedCustomizations: boolean) {
  return filterTag("hh", checkUnselectedCustomizations);
}

function filterMyriad(card: Card) {
  return !!card.myriad;
}

/**
 * Restrictions
 */

function filterRestrictions(card: Card, investigator: Card) {
  // placeholder investigators don't have restrictions
  if (
    investigator.official === false &&
    SPECIAL_CARD_CODES.GENERIC_CUSTOM_INVESTIGATORS.some(
      (code) => code === investigator.code,
    )
  ) {
    return true;
  }

  if (Array.isArray(card.restrictions?.faction)) {
    return card.restrictions.faction.includes(investigator.faction_code);
  }

  if (Array.isArray(card.restrictions?.trait)) {
    const targetTraits = card.restrictions.trait;

    return splitMultiValue(investigator.real_traits).some((t) =>
      targetTraits.includes(t.toLowerCase()),
    );
  }

  return true;
}

export function filterProperties(
  filterState: PropertiesFilter,
  lookupTables: LookupTables,
) {
  const filters: Filter[] = [];

  if (filterState.bonded) {
    filters.push(filterBonded);
  }

  if (filterState.customizable) {
    filters.push(filterCustomizable);
  }

  if (filterState.exile) {
    filters.push(filterExile);
  }

  if (filterState.fast) {
    filters.push(filterFast(lookupTables.properties.fast));
  }

  if (filterState.unique) {
    filters.push(filterUnique);
  }

  if (filterState.permanent) {
    filters.push(filterPermanent);
  }

  if (filterState.seal) {
    filters.push(filterSeal);
  }

  if (filterState.victory) {
    filters.push(filterVictory);
  }

  if (filterState.healsDamage) {
    filters.push(filterHealsDamage(true));
  }

  if (filterState.healsHorror) {
    filters.push(filterHealsHorror(true));
  }

  if (filterState.succeedBy) {
    filters.push(filterSucceedBy(lookupTables.properties.succeedBy));
  }

  if (filterState.specialist) {
    filters.push(isSpecialist);
  }

  if (filterState.multiClass) {
    filters.push(filterMulticlass);
  }

  if (filterState.myriad) {
    filters.push(filterMyriad);
  }

  if (filterState.exceptional) {
    filters.push(filterExceptional);
  }

  return and(filters);
}

/**
 * Skill Icons
 */

function filterSkill(skill: SkillKey, amount: number) {
  return (card: Card) =>
    card.type_code !== "investigator" &&
    (card[`skill_${skill}`] ?? 0) >= amount;
}

function filterSkillRange(skill: SkillKey, range: [number, number]) {
  return (card: Card) =>
    (card[`skill_${skill}`] ?? 0) >= range[0] &&
    (card[`skill_${skill}`] ?? 0) <= range[1];
}

export function filterSkillIcons(filterState: SkillIconsFilter) {
  const iconFilter: Filter[] = [];
  const anyFilter: Filter[] = [];

  const anyValue = filterState.any;

  for (const skill of SKILL_KEYS) {
    const value = filterState[skill];

    if (value) {
      iconFilter.push(filterSkill(skill, value));
    } else if (anyValue) {
      anyFilter.push(filterSkill(skill, anyValue));
    }
  }

  const filter = anyFilter.length
    ? and([or(anyFilter), and(iconFilter)])
    : and(iconFilter);

  return filter;
}

export function filterInvestigatorSkills(
  filterState: InvestigatorSkillsFilter,
) {
  const filters = Object.entries(filterState).reduce((acc, [skill, value]) => {
    if (!value) return acc;
    acc.push(filterSkillRange(skill as SkillKey, value));
    return acc;
  }, [] as Filter[]);

  return and(filters);
}

/**
 * Subtype
 */

export function filterSubtypes(filter: SubtypeFilter) {
  return (card: Card) => {
    return (
      (!!card.subtype_code &&
        filter[card.subtype_code as keyof SubtypeFilter]) ||
      (!card.subtype_code && filter["none"])
    );
  };
}

/**
 * Taboo Set
 */

export function filterTabooSet(tabooSetId: number, metadata: Metadata) {
  return (card: Card) => !!lookupTaboo(metadata, card.code, tabooSetId);
}

/**
 * Text
 */

function filterTextExact(text: string) {
  return (card: Card) => {
    return !!(
      card.real_text?.includes(text) ||
      card.real_customization_text?.includes(text)
    );
  };
}

function filterText(regex: string) {
  try {
    const re = new RegExp(regex);

    return (card: Card) => {
      return (
        !!card.real_customization_text?.match(re) ||
        !!card.real_back_text?.match(re) ||
        !!card.real_text?.match(re)
      );
    };
  } catch {
    console.error("invalid regex, ignoring deck_option:", regex);
    return () => true;
  }
}

/**
 * Trait
 */

export function filterTraits(
  filterState: MultiselectFilter,
  includeUnselectedCustomizationTraits?: boolean,
) {
  const filters: Filter[] = [];

  for (const key of filterState) {
    filters.push((card: Card) => {
      const matches = matchesTrait(card, key);

      if (
        matches ||
        !card.customization_options ||
        !includeUnselectedCustomizationTraits
      ) {
        return matches;
      }

      return !!card.customization_options?.some((o) => matchesTrait(o, key));
    });
  }

  return or(filters);
}

function lower(s: string[]) {
  return s.map((t) => t.toLowerCase());
}

function matchesTrait(
  card: { real_traits?: string | null; traits?: string | null },
  trait: string,
) {
  const baseTraits = lower(splitMultiValue(card.real_traits));
  const lowerTrait = trait.toLowerCase();

  const matches = baseTraits.includes(lowerTrait);
  if (matches || card.real_traits === card.traits) {
    return matches;
  }

  return lower(splitMultiValue(card.traits)).includes(lowerTrait);
}

/**
 * Type
 */

export function filterType(enabledTypeCodes: MultiselectFilter) {
  return (card: Card) => enabledTypeCodes.includes(card.type_code);
}

/**
 * Investigator access
 */

function filterRequired(
  investigator: Card,
  lookupTables: LookupTables,
  investigatorFront?: Card,
) {
  const canonicalCode = investigatorFront?.code ?? investigator.code;

  const canAccessParallels =
    canonicalCode === SPECIAL_CARD_CODES.PARALLEL_ROLAND ||
    canonicalCode === SPECIAL_CARD_CODES.PARALLEL_WENDY;

  return (card: Card) => {
    if (!card.restrictions?.investigator) return false;

    const isSignature =
      !!card.restrictions.investigator[investigator.code] ||
      (!!investigator.duplicate_of_code &&
        !!card.restrictions.investigator[investigator.duplicate_of_code]) ||
      (!!investigator.alternate_of_code &&
        !!card.restrictions.investigator[investigator.alternate_of_code]);

    const isParallel =
      lookupTables.relations.parallelCards[investigator.code]?.[card.code];

    if (isSignature && isParallel) return canAccessParallels;

    return isSignature;
  };
}

// Customizable options can alter whether an investigator has access to a card.
// Example: a card gains a trait, or the option to heal horror.
// Example: checking options alters the card's level.
//  -> when showing options, we want to show these cards if an investigator has access to at least one possible configuration of the card.
//  -> when validating decks, we only consider the currently applied customizations.
type CustomizableFilterOptions = {
  level: "actual" | "all";
  properties: "actual" | "all";
};

export type InvestigatorAccessConfig = {
  additionalDeckOptions?: DeckOption[];
  customizable?: CustomizableFilterOptions;
  // Some || investigators have different traits on their front.
  // In order for trait-based access like specialist to work, we need to consider both sides.
  investigatorFront?: Card;
  limitedAccess?: LimitedAccessFilter;
  selections?: Selections;
  targetDeck?: "slots" | "extraSlots" | "both";
};

export function makeOptionFilter(
  option: DeckOption,
  buildQlInterpeter: Interpreter | undefined,
  lookupTables: LookupTables,
  config?: InvestigatorAccessConfig,
) {
  // unknown rules or duplicate rules.
  if (
    option.deck_size_select ||
    option.tag?.includes("st") ||
    option.tag?.includes("uc")
  ) {
    return undefined;
  }

  const optionFilter = [];

  let filterCount = 0;

  if (option.faction_select) {
    filterCount += 1;

    const targetKey = option.id ?? "faction_selected";

    const selection = config?.selections?.[targetKey]?.value;

    optionFilter.push(
      typeof selection === "string"
        ? filterFactions([selection])
        : filterFactions(option.faction_select),
    );
  }

  // parallel wendy + marion
  if (option.option_select) {
    const selectFilters: Filter[] = [];

    let selection = config?.selections?.[option.id ?? "option_selected"]?.value;
    selection = isOptionSelect(selection) ? selection.id : undefined;

    for (const select of option.option_select) {
      if (selection && select.id !== selection) {
        continue;
      }

      const {
        optionFilter: optionSelectFilters,
        filterCount: optionSelectFilterCount,
      } = parseOption(buildQlInterpeter, lookupTables, select, config);

      if (optionSelectFilterCount <= 1) {
        console.debug("unknown option select", select);
      }

      selectFilters.push(and(optionSelectFilters));
    }

    filterCount += selectFilters.length + 1;
    optionFilter.push(or(selectFilters));
  }

  const parsed = parseOption(buildQlInterpeter, lookupTables, option, config);
  optionFilter.push(...parsed.optionFilter);
  filterCount += parsed.filterCount;

  if (filterCount <= 1 && !option.atleast) {
    console.debug("unknown deck requirement", option);
  }

  return filterCount > 1 ? and(optionFilter) : undefined;
}

function parseOption(
  buildQlInterpeter: Interpreter | undefined,
  lookupTables: LookupTables,
  option: DeckOption,
  config?: InvestigatorAccessConfig,
) {
  const optionFilter: Filter[] = [];
  let filterCount = 0;

  if (option.limit || option.not) {
    filterCount += 1;
  }

  if (option.faction) {
    filterCount += 1;
    optionFilter.push(filterFactions(option.faction));
  }

  if (option.base_level || option.level) {
    const level = option.base_level ?? option.level;
    if (level) {
      filterCount += 1;
      optionFilter.push(
        filterCardLevel(
          [level.min, level.max],
          buildQlInterpeter,
          lookupTables,
          {
            customizable: config?.customizable,
          },
        ),
      );
    }
  }

  if (option.permanent) {
    optionFilter.push(filterPermanent);
    // explicit `false` means "forbidden", absence of `permanent` means "either allowed".
  } else if (option.permanent === false) {
    optionFilter.push(not(filterPermanent));
  }

  if (option.trait) {
    filterCount += 1;

    optionFilter.push(
      filterTraits(option.trait, config?.customizable?.properties === "all"),
    );
  }

  if (option.uses) {
    filterCount += 1;

    const usesFilters: Filter[] = [];

    for (const uses of option.uses) {
      usesFilters.push(filterUses(uses));
    }

    optionFilter.push(or(usesFilters));
  }

  if (option.type) {
    filterCount += 1;
    optionFilter.push(filterType(option.type));
  }

  // tag-based access
  if (option.tag?.length) {
    filterCount += 1;
    const ors: Filter[] = [];

    for (const tag of option.tag) {
      ors.push(filterTag(tag, config?.customizable?.properties === "all"));
    }

    optionFilter.push(or(ors));
  }

  // text-based access
  if (option.text && !option.tag?.length) {
    filterCount += 1;
    const ors: Filter[] = [];

    for (const text of option.text) {
      ors.push(filterText(text));
    }

    optionFilter.push(or(ors));
  }

  if (option.text_exact && !option.tag?.length) {
    filterCount += 1;
    const ors: Filter[] = [];

    for (const text of option.text_exact) {
      ors.push(filterTextExact(text));
    }

    optionFilter.push(or(ors));
  }

  // slot-based access
  if (option.slot) {
    filterCount += 1;
    const ors: Filter[] = [];

    for (const slot of option.slot) {
      ors.push(filterSlots(slot));
    }

    optionFilter.push(or(ors));
  }

  if (buildQlInterpeter && option.buildql_query) {
    filterCount += 2;
    try {
      const parsed = buildQlInterpeter.evaluate(parse(option.buildql_query));
      parsed({} as Card); // test for runtime errors
      optionFilter.push((card) => {
        try {
          return parsed(card);
        } catch {
          return false;
        }
      });
    } catch (err) {
      console.warn(err);
    }
  }

  return { filterCount, optionFilter };
}

export function filterInvestigatorAccess(
  investigatorBack: Card,
  buildQlInterpeter: Interpreter | undefined,
  lookupTables: LookupTables,
  config?: InvestigatorAccessConfig,
): Filter | undefined {
  const mode = config?.targetDeck ?? "slots";

  let investigator = investigatorBack;

  if (config?.investigatorFront) {
    investigator = {
      ...investigatorBack,
      real_traits:
        config.investigatorFront.real_traits ?? investigatorBack.real_traits,
    };
  }

  const deckFilter =
    mode !== "extraSlots"
      ? makePlayerCardsFilter(
          investigator,
          lookupTables,
          "deck_options",
          "deck_requirements",
          buildQlInterpeter,
          config,
        )
      : undefined;

  const extraDeckFilter =
    mode !== "slots"
      ? makePlayerCardsFilter(
          investigator,
          lookupTables,
          "side_deck_options",
          "side_deck_requirements",
          buildQlInterpeter,
          config,
        )
      : undefined;

  if (mode !== "extraSlots" && !deckFilter) {
    console.warn(
      `filter is a noop: ${investigator.code} is not an investigator.`,
    );
  }

  if (mode === "slots") return deckFilter;
  if (mode === "extraSlots") return extraDeckFilter;

  const filters = [];

  if (deckFilter) filters.push(deckFilter);
  if (extraDeckFilter) filters.push(extraDeckFilter);
  return or(filters);
}

function makePlayerCardsFilter(
  investigator: Card,
  lookupTables: LookupTables,
  optionsAccessor: "deck_options" | "side_deck_options",
  requiredAccessor: "deck_requirements" | "side_deck_requirements",
  buildQlInterpeter: Interpreter | undefined,
  config?: InvestigatorAccessConfig,
) {
  let options = investigator[optionsAccessor];
  const requirements = investigator[requiredAccessor]?.card ?? {};

  if (!options) {
    return undefined;
  }

  // normalize parallel investigators to root for lookups.
  const code = investigator.alternate_of_code ?? investigator.code;

  // special case: suzi's additional deck options allow any xp card.
  if (code === SPECIAL_CARD_CODES.SUZI) {
    options = [...options];
    options.splice(1, 0, {
      level: { max: 5, min: 0 },
      faction: ["neutral", "guardian", "mystic", "rogue", "seeker", "survivor"],
    });
  }

  const showUnlimited = isUnlimitedAccessShown(config?.limitedAccess);

  const ands: Filter[] = [
    (card: Card) => filterRestrictions(card, investigator),
    not(filterType(["investigator", "location", "story"])),
  ];

  const ors: Filter[] = [];

  if (showUnlimited) {
    if (config?.targetDeck === "extraSlots") {
      ors.push((card: Card) => card.code in requirements);
    } else {
      ors.push(
        filterRequired(investigator, lookupTables, config?.investigatorFront),
        (card: Card) =>
          card.subtype_code === "basicweakness" &&
          filterRestrictions(card, investigator),
        (card: Card) => {
          return (
            !!card.encounter_code &&
            card.xp == null &&
            !!cardLimit(card) &&
            !card.double_sided &&
            card.faction_code !== "mythos"
          );
        },
      );
    }
  }

  const filters: Filter[] = [];

  for (const option of options) {
    const filter = makeOptionFilter(
      option,
      buildQlInterpeter,
      lookupTables,
      config,
    );

    if (!filter) continue;

    if (option.not) {
      // When encountering a NOT, every filter that comes before can be considered an "unless".
      ands.push(filters.length ? notUnless(filter, [...filters]) : not(filter));
    } else if (!isDeckOptionShown(option, config?.limitedAccess)) {
      if (!option.limit) {
        ands.push(not(filter));
      }
    } else {
      filters.push(filter);
    }
  }

  ors.push(...filters);

  if (config?.targetDeck !== "extraSlots" && config?.additionalDeckOptions) {
    for (const option of config.additionalDeckOptions) {
      const filter = makeOptionFilter(
        option,
        buildQlInterpeter,
        lookupTables,
        config,
      );

      if (!filter) continue;

      if (option.not) {
        ands.push(not(filter));
      } else if (!isDeckOptionShown(option, config?.limitedAccess)) {
        if (!option.limit) {
          ands.push(not(filter));
        }
      } else {
        ors.push(filter);
      }
    }
  }

  if (!ors.length) {
    return () => false;
  }

  return and([or(ors), ...ands]);
}

export function filterInvestigatorWeaknessAccess(
  investigator: Card,
  lookupTables: LookupTables,
  config?: InvestigatorAccessConfig,
) {
  const ors: Filter[] =
    config?.targetDeck !== "extraSlots"
      ? [
          filterRequired(investigator, lookupTables, config?.investigatorFront),
          (c) =>
            filterSubtypes({
              basicweakness: true,
              weakness: false,
              none: false,
            })(c) && filterRestrictions(c, investigator),
          (card: Card) => card.xp == null && !card.restrictions && !card.hidden,
        ]
      : [(c: Card) => !!investigator.side_deck_requirements?.card?.[c.code]];

  return and([
    filterSubtypes({ basicweakness: true, weakness: true, none: false }),
    not(filterBonded),
    or(ors),
  ]);
}

export function getSealedCardQuantity(
  sealedDeck: SealedDeckResponse["cards"],
  lookupTables: LookupTables,
  code: string,
) {
  const duplicateCodes = Object.keys(
    lookupTables.relations.duplicates[code] ?? {},
  );

  return [code, ...duplicateCodes].reduce(
    (quantity, cardCode) => Math.max(quantity, sealedDeck[cardCode] ?? 0),
    0,
  );
}

export function filterSealedPool(
  sealedDeck: SealedDeckResponse["cards"],
  lookupTables: LookupTables,
) {
  return (card: Card) =>
    getSealedCardQuantity(sealedDeck, lookupTables, card.code) > 0;
}

export function filterSealed(
  sealedDeck: SealedDeckResponse["cards"],
  lookupTables: LookupTables,
) {
  const poolFilter = filterSealedPool(sealedDeck, lookupTables);

  return (card: Card) => card.xp == null || poolFilter(card);
}

export function filterDuplicatesFromContext(
  filteredCards: Card[],
  activeList: List,
  metadata: Metadata,
  lookupTables: LookupTables,
  deck: ResolvedDeck | undefined,
  collection: Collection,
) {
  const cardPool = deck?.cardPool
    ? resolveLimitedPoolPacks(metadata, deck.cardPool).map((p) => p.code)
    : undefined;

  const packFilterValue = currentFilterValue(activeList, "pack");
  const cycleFilterValue = currentFilterValue(activeList, "cycle");

  const cardPoolEmpty = isEmpty(cardPool);
  const packFilterEmpty = isEmpty(packFilterValue);
  const cycleFilterEmpty = isEmpty(cycleFilterValue);

  function printingMatches(c: string) {
    if (cardPoolEmpty && packFilterEmpty && cycleFilterEmpty) {
      return true;
    }

    const card = metadata.cards[c];

    const packCodes = new Set([
      card.pack_code,
      ...Object.keys(lookupTables.reprintPacksByPack[card.pack_code] || {}),
    ]);

    const cycleCodes = new Set(
      Array.from(packCodes).map((code) => {
        const pack = metadata.packs[code];
        return pack.cycle_code;
      }),
    );

    return (
      (cardPoolEmpty || cardPool.some((p) => packCodes.has(p))) &&
      (packFilterEmpty || packFilterValue.some((p) => packCodes.has(p))) &&
      (cycleFilterEmpty || cycleFilterValue.some((p) => cycleCodes.has(p)))
    );
  }

  const resolutions = filteredCards.reduce((acc, card) => {
    // if the deck contains the card, prefer this version.
    if (containsCard(deck, card)) {
      acc.set(card.code, true);
      return acc;
    }

    if (acc.has(card.code)) return acc;

    const duplicates = lookupTables.relations.duplicates[card.code];
    const reprints = lookupTables.relations.reprints[card.code];

    // cards without duplicates pass through.
    if (!reprints && !duplicates) {
      acc.set(card.code, true);
      return acc;
    }

    const reprintCodes = Object.keys(reprints ?? {});
    const duplicateCodes = Object.keys(duplicates ?? {});

    // if the deck contains any other printing, hide this one.
    if (
      [...duplicateCodes].some((c) => containsCard(deck, metadata.cards[c]))
    ) {
      acc.set(card.code, false);
      return acc;
    }

    // any matching reprint is displayed.
    for (const c of reprintCodes) {
      acc.set(c, printingMatches(c));
    }

    // fold duplicates into the first matching printing.
    const allDuplicates = [...duplicateCodes, card.code];

    const matchedDuplicates = allDuplicates
      .filter((c) => printingMatches(c))
      .sort((a, b) => {
        const aCard = metadata.cards[a];
        const bCard = metadata.cards[b];

        const aOwned = ownedCardCount({
          card: aCard,
          metadata,
          lookupTables,
          collection,
          showAllCards: false,
        });

        const bOwned = ownedCardCount({
          card: bCard,
          metadata,
          lookupTables,
          collection,
          showAllCards: false,
        });

        if (aOwned !== bOwned) {
          return bOwned - aOwned;
        }

        const aPack = metadata.packs[aCard.pack_code];
        const bPack = metadata.packs[bCard.pack_code];

        const aCycle = metadata.cycles[aPack.cycle_code];
        const bCycle = metadata.cycles[bPack.cycle_code];

        const cycleDiff = aCycle.position - bCycle.position;

        if (cycleDiff === 0) {
          return aPack.position - bPack.position;
        }

        return aCycle.position - bCycle.position;
      });

    const firstMatch = matchedDuplicates[0];

    for (const c of allDuplicates) {
      if (c === firstMatch) {
        acc.set(c, true);
      } else if (firstMatch) {
        acc.set(c, false);
      }
    }

    return acc;
  }, new Map<string, boolean>());

  return (card: Card) => resolutions.get(card.code);
}

export function containsCard(
  deck: ResolvedDeck | undefined,
  card: Card,
): boolean {
  if (!deck) return false;
  return (
    deck.slots[card.code] != null ||
    deck.extraSlots?.[card.code] != null ||
    deck.sideSlots?.[card.code] != null ||
    deck.investigator_code === card.code ||
    deck.metaParsed.alternate_front === card.code ||
    deck.metaParsed.alternate_back === card.code
  );
}

function currentFilterValue<K extends keyof FilterMapping>(
  activeList: List,
  key: K,
): FilterMapping[K] | undefined {
  const filterIndex = activeList.filters.findIndex(
    (f) => f === key && activeList.filtersEnabled,
  );

  const value = filterIndex
    ? (activeList.filterValues[filterIndex]?.value as FilterMapping[K])
    : undefined;

  return value;
}
