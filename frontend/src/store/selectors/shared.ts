import type { Card, Cycle, Pack } from "@arkham-build/shared";
import { createSelector } from "reselect";
import { official } from "@/utils/card-utils";
import { SearchTextCache } from "@/utils/fuzzy";
import i18n from "@/utils/i18n";
import { isEmpty } from "@/utils/is-empty";
import { time, timeEnd } from "@/utils/time";
import { fields } from "../lib/buildql/fields";
import { Interpreter } from "../lib/buildql/interpreter";
import { ownedCardCount } from "../lib/card-ownership";
import { addProjectToMetadata, cloneMetadata } from "../lib/fan-made-content";
import { createLookupTables } from "../lib/lookup-tables";
import type { LookupTables } from "../lib/lookup-tables.types";
import type { ResolvedDeck } from "../lib/types";
import type { StoreState } from "../slices";
import { isFanMadeContentFilterObject } from "../slices/lists.type-guards";
import type { Metadata } from "../slices/metadata.types";

export const selectMetadata = createSelector(
  (state: StoreState) => state.metadata,
  (state: StoreState) => state.fanMadeData.projects,
  (state: StoreState) => state.ui.fanMadeContentCache,
  (metadata, fanMadeProjects, cache) => {
    const projects = Object.values(fanMadeProjects);

    if (isEmpty(projects) && isEmpty(cache?.cards)) return metadata;

    time("select_custom_data");

    const meta = cloneMetadata(metadata);

    for (const project of projects) {
      addProjectToMetadata(meta, project);
    }

    if (cache?.cycles) {
      for (const cycle of Object.values(cache.cycles)) {
        if (!meta.cycles[cycle.code]) {
          meta.cycles[cycle.code] = cycle;
        }
      }
    }

    if (cache?.packs) {
      for (const pack of Object.values(cache.packs)) {
        if (!meta.packs[pack.code]) {
          meta.packs[pack.code] = pack;
        }
      }
    }

    if (cache?.cards) {
      for (const card of Object.values(cache.cards)) {
        if (!meta.cards[card.code]) {
          meta.cards[card.code] = card;
        }
      }
    }

    if (cache?.encounter_sets) {
      for (const set of Object.values(cache.encounter_sets)) {
        if (!meta.encounterSets[set.code]) {
          meta.encounterSets[set.code] = set;
        }
      }
    }

    timeEnd("select_custom_data");

    return meta as Metadata;
  },
);

export const selectSearchTextCache = createSelector(
  selectMetadata,
  () => new SearchTextCache(),
);

const selectResolvedTabooSetId = createSelector(
  (state: StoreState) => state.settings,
  selectMetadata,
  selectSettingsTabooId,
);

export const selectLookupTables = createSelector(
  selectMetadata,
  selectResolvedTabooSetId,
  createLookupTables,
);

export const selectIsInitialized = (state: StoreState) => {
  return state.ui.initialized;
};

export const selectCanCheckOwnership = (state: StoreState) =>
  !state.settings.showAllCards;

export const selectCollection = createSelector(
  selectMetadata,
  (state: StoreState) => state.settings,
  (metadata, settings) => {
    const collection = {
      ...settings.collection,
      ...Object.fromEntries(
        Object.entries(metadata.packs)
          .filter(([, pack]) => !official(pack))
          .map((pack) => [pack[0], 1]),
      ),
    };

    return settings.showPreviews
      ? {
          ...collection,
          ...Object.values(metadata.packs)
            .filter((p) => p.preview)
            .reduce(
              (acc, { code }) => {
                acc[code] = 1;
                return acc;
              },
              {} as Record<string, number>,
            ),
        }
      : collection;
  },
);

export const selectCardOwnedCount = createSelector(
  selectMetadata,
  selectLookupTables,
  selectCollection,
  (state: StoreState) => state.settings,
  (metadata, lookupTables, collection, settings) => {
    return (card: Card) => {
      return ownedCardCount({
        card,
        metadata,
        lookupTables,
        collection,
        showAllCards: settings.showAllCards,
      });
    };
  },
);

export const selectBackCard = createSelector(
  selectMetadata,
  selectLookupTables,
  (_: StoreState, code: string) => code,
  (metadata, lookupTables, code) => {
    const card = metadata.cards[code];
    if (!card) return undefined;

    if (card.back_link_id) {
      return metadata.cards[card.back_link_id];
    }

    if (card.hidden) {
      const backCode = Object.keys(
        lookupTables.relations.fronts[code] ?? {},
      ).at(0);

      return backCode ? metadata.cards[backCode] : undefined;
    }

    return undefined;
  },
);

export const selectLocaleSortingCollator = createSelector(
  (state: StoreState) => state.settings.locale,
  (state: StoreState) => state.settings.sortIgnorePunctuation,
  (locale, ignorePunctuation) => {
    return new Intl.Collator(locale, {
      ignorePunctuation,
      sensitivity: "base",
      usage: "sort",
    });
  },
);

export function selectSettingsTabooId(
  settings: StoreState["settings"],
  metadata: Metadata,
) {
  const tabooSetId = settings.tabooSetId;

  if (tabooSetId === "latest") {
    const id = Object.keys(metadata.tabooSets)
      .sort((a, b) => +a - +b) // INVARIANT: taboo set ids are integers
      .pop();
    return id ? +id : undefined;
  }

  return tabooSetId;
}

export const selectCardMapper = createSelector(selectMetadata, (metadata) => {
  return (code: string) => metadata.cards[code];
});

export const selectTraitMapper = createSelector(
  selectLocaleSortingCollator,
  (_) => {
    return (code: string) => {
      const key = `common.traits.${code}`;
      const name = i18n.exists(key) ? i18n.t(key) : code;
      return { code, name };
    };
  },
);

export const selectSkillMapper = createSelector(
  selectLocaleSortingCollator,
  (_) => {
    return (code: string) => {
      return {
        code,
        name: i18n.t(`common.skill.${code}`),
      };
    };
  },
);

export type Printing = {
  id: string;
  card: Card;
  pack: Pack;
  cycle: Cycle;
};

export const selectActiveList = (state: StoreState) => {
  const active = state.activeList;
  return active ? state.lists[active] : undefined;
};

const selectRelationsContentType = createSelector(
  selectActiveList,
  (state: StoreState) => state.settings.cardListsDefaultContentType,
  (activeList, defaultContentType) => {
    if (activeList) {
      const { filters, filterValues } = activeList;

      const idx = filters.indexOf("fan_made_content");
      const filterValue = idx !== -1 ? filterValues[idx] : undefined;

      if (isFanMadeContentFilterObject(filterValue)) return filterValue.value;
    }

    return defaultContentType;
  },
);

export const selectRelationsContentFilter = createSelector(
  selectRelationsContentType,
  (contentType) => (card: Card) =>
    contentType === "all" || official(card) === (contentType === "official"),
);

export const selectPrintingsForCard = createSelector(
  selectMetadata,
  selectLookupTables,
  selectLocaleSortingCollator,
  (state: StoreState) => state.settings.showPreviews,
  selectRelationsContentFilter,
  (_: StoreState, code: string) => code,
  (metadata, lookupTables, collator, showPreviews, contentFilter, cardCode) => {
    const packCodes = collectPrintingCodes(cardCode, lookupTables).reduce(
      (acc, code) => {
        const card = metadata.cards[code];

        if (!card) return acc;

        const isSelectedCard = code === cardCode;
        const canShow =
          isSelectedCard ||
          (contentFilter(card) && (showPreviews || !card.preview));

        if (!canShow) return acc;

        acc.set(card.pack_code, card);
        const reprintPacks = lookupTables.reprintPacksByPack[card.pack_code];

        if (reprintPacks) {
          Object.keys(reprintPacks).forEach((reprintCode) => {
            const targetType = card.encounter_code ? "campaign" : "player";
            if (metadata.packs[reprintCode]?.reprint_type === targetType) {
              acc.set(reprintCode, card);
            }
          });
        }

        return acc;
      },
      new Map<string, Card>(),
    );

    const printings = Array.from(packCodes.entries())
      .map(([packCode, card]) => {
        const pack = metadata.packs[packCode];
        const cycle = metadata.cycles[pack.cycle_code];
        return {
          card,
          cycle,
          id: `${pack.code}-${card.code}`,
          pack,
        } as Printing;
      })
      .sort((a, b) => {
        if (official(a.cycle) !== official(b.cycle)) {
          return a.cycle.official ? -1 : 1;
        }

        if (official(a.cycle) && official(b.cycle)) {
          if (a.cycle.position !== b.cycle.position) {
            return a.cycle.position - b.cycle.position;
          }
        } else {
          const cycleNameComparison = collator.compare(
            a.cycle.real_name,
            b.cycle.real_name,
          );

          if (cycleNameComparison !== 0) {
            return cycleNameComparison;
          }
        }

        if (a.cycle.code === "core" && b.cycle.code === "core") {
          return a.pack.position - b.pack.position;
        }

        // invert: mythos packs first, reprints second
        return b.pack.position - a.pack.position;
      });

    return printings;
  },
);

export const selectBuildQlInterpreterWithOptions = createSelector(
  selectMetadata,
  selectLookupTables,
  selectSearchTextCache,
  (_: StoreState, __: ResolvedDeck | undefined, matchBacks: boolean) =>
    matchBacks,
  (state: StoreState) => state.cardTags,
  (_: StoreState, deck: ResolvedDeck | undefined) => deck,
  (metadata, lookupTables, searchTextCache, matchBacks, cardTags, deck) => {
    return new Interpreter({
      fields,
      fieldLookupContext: {
        cardTags,
        deck,
        deckCardTags: deck?.deckCardTags,
        i18n,
        lookupTables,
        matchBacks,
        metadata,
      },
      searchTextCache,
    });
  },
);

export function selectBuildQlInterpreter(
  state: StoreState,
  deck?: ResolvedDeck,
) {
  return selectBuildQlInterpreterWithOptions(
    state,
    deck,
    !!selectActiveList(state)?.search?.includeBacks,
  );
}

export const selectStaticBuildQlInterpreter = createSelector(
  selectMetadata,
  selectLookupTables,
  selectSearchTextCache,
  (state: StoreState) => !!selectActiveList(state)?.search?.includeBacks,
  (state: StoreState) => state.cardTags,
  (metadata, lookupTables, searchTextCache, matchBacks, cardTags) => {
    return new Interpreter({
      fields,
      fieldLookupContext: {
        cardTags,
        deck: undefined,
        i18n,
        lookupTables,
        matchBacks,
        metadata,
      },
      searchTextCache,
    });
  },
);

function collectPrintingCodes(cardCode: string, lookupTables: LookupTables) {
  const firstHop = collectPrintingNeighborCodes([cardCode], lookupTables);
  const secondHop = collectPrintingNeighborCodes(firstHop, lookupTables);

  return Array.from(new Set([cardCode, ...firstHop, ...secondHop]));
}

function collectPrintingNeighborCodes(
  cardCodes: string[],
  lookupTables: LookupTables,
) {
  return cardCodes.flatMap((code) => {
    const duplicates = Object.keys(
      lookupTables.relations.duplicates[code] ?? {},
    );
    const reprints = Object.keys(lookupTables.relations.reprints[code] ?? {});
    const basePrints = Object.keys(
      lookupTables.relations.basePrints[code] ?? {},
    );

    return [...duplicates, ...reprints, ...basePrints];
  });
}
