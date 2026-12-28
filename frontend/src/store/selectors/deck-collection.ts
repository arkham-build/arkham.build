import type { DeckSort, StorageProvider } from "@arkham-build/shared";
import { FACTION_ORDER, type FactionName } from "@arkham-build/shared";
import { createSelector } from "reselect";
import { displayAttribute } from "@/utils/card-utils";
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import { formatProviderName } from "@/utils/formatting";
import { and, or } from "@/utils/fp";
import { fuzzyMatch, prepareNeedle } from "@/utils/fuzzy";
import i18n from "@/utils/i18n";
import type { LookupTables } from "../lib/lookup-tables.types";
import { deckTags } from "../lib/resolve-deck";
import type { DeckSummary, ResolvedDeck } from "../lib/types";
import type { StoreState } from "../slices";
import { createArchiveFolder } from "../slices/data";
import type { Folder } from "../slices/data.types";
import type {
  DeckFiltersKey,
  DeckProperties,
  DeckPropertyName,
  DeckValidity,
  RangeMinMax,
} from "../slices/deck-collection.types";
import type { MultiselectFilter } from "../slices/lists.types";
import { selectDeckFolderLookup, selectLocalDeckSummaries } from "./decks";
import {
  selectLocaleSortingCollator,
  selectLookupTables,
  selectMetadata,
  selectSearchTextCache,
} from "./shared";

// Arbitrarily chosen for now
const MATCHING_MAX_TOKEN_DISTANCE_DECKS = 4;

const selectDeckFilters = (state: StoreState) => state.deckCollection.filters;

export const selectDeckFilterValue = createSelector(
  selectDeckFilters,
  (_: StoreState, filter: DeckFiltersKey) => filter,
  (filters, filter) => filters[filter],
);

// Search
export const selectDeckSearchTerm = (state: StoreState) =>
  state.deckCollection.filters.search;

// Faction
export const selectDeckFactionFilter = (state: StoreState) =>
  state.deckCollection.filters.faction;

const filterDeckByFaction = (faction: string) => {
  return (deck: DeckSummary) =>
    deck.investigatorFront.card.faction_code === faction;
};

const makeDeckFactionFilter = (values: MultiselectFilter) => {
  return or(values.map((value) => filterDeckByFaction(value)));
};

// Tag
const filterDeckByTag = (tag: string) => {
  return (deck: DeckSummary) => deckTags(deck).includes(tag);
};

const makeDeckTagsFilter = (values: MultiselectFilter) => {
  return or(values.map((value) => filterDeckByTag(value)));
};

export const selectTagsChanges = createSelector(
  selectDeckFilters,
  (filters) => {
    const tagsFilters = filters.tags;
    if (!tagsFilters.length) return "";
    return tagsFilters.join(` ${i18n.t("common.or")} `);
  },
);

const filterDeckByCard = (cardCode: string, lookupTables: LookupTables) => {
  return (deck: DeckSummary) => {
    const allCodes = [
      ...Object.keys(deck.slots),
      ...Object.keys(deck.sideSlots ?? {}),
      ...Object.keys(deck.extraSlots ?? {}),
    ];

    const duplicates = Object.keys(
      lookupTables.relations.duplicates[cardCode] ?? {},
    );
    return allCodes.some(
      (code) => code === cardCode || duplicates.includes(code),
    );
  };
};

const makeDeckCardsFilter = (
  values: MultiselectFilter,
  lookupTables: LookupTables,
) => {
  return and(values.map((value) => filterDeckByCard(value, lookupTables)));
};

export const selectCardsChanges = createSelector(
  selectDeckFilters,
  selectMetadata,
  (filters, metadata) => {
    const cardsFilters = filters.cards;
    if (!cardsFilters.length) return "";
    return cardsFilters
      .map((code) => displayAttribute(metadata.cards[code], "name"))
      .join(` ${i18n.t("filters.and")} `);
  },
);

// Properties
const selectDeckPropertiesFilter = (state: StoreState) =>
  state.deckCollection.filters.properties;

export const selectDeckProperties = createSelector(
  (state: StoreState) => state.deckCollection.filters.properties,
  (_) => {
    return {
      parallel: i18n.t("common.parallel"),
    } as Record<string, string>;
  },
);

export const selectDeckPropertiesChanges = createSelector(
  selectDeckPropertiesFilter,
  selectDeckProperties,
  (filterValues, properties) => {
    return Object.keys(filterValues)
      .filter((prop) => filterValues[prop as DeckPropertyName])
      .map((prop) => properties[prop])
      .join(` ${i18n.t("filters.and")} `);
  },
);

const makeDeckPropertiesFilter = (properties: DeckProperties) => {
  const filters = [];
  for (const property of Object.keys(properties)) {
    if (properties[property as DeckPropertyName]) {
      switch (property) {
        case "parallel": {
          filters.push((deck: DeckSummary) =>
            Boolean(
              deck.investigatorFront.card.parallel ||
              deck.investigatorBack.card.parallel,
            ),
          );
        }
      }
    }
  }
  return and(filters);
};

// Validity
const makeDeckValidityFilter = (value: Omit<DeckValidity, "all">) => {
  switch (value) {
    case "valid":
      return (deck: DeckSummary) => deck.problem == null;
    case "invalid":
      return (deck: DeckSummary) => Boolean(deck.problem);
    default:
      return () => true;
  }
};

// Exp Cost
export const selectDecksMinMaxXpCost = createSelector(
  selectLocalDeckSummaries,
  (decks) => {
    const minmax: RangeMinMax = decks.reduce<[number, number]>(
      (acc, val) => {
        const { xpRequired } = val.stats;
        acc[0] = Math.min(acc[0], xpRequired);
        acc[1] = Math.max(acc[1], xpRequired);
        return acc;
      },
      [Number.POSITIVE_INFINITY, 0],
    );
    return minmax;
  },
);

export const selectXpCostChanges = createSelector(
  selectDeckFilters,
  (filters) => {
    const xpMinMax = filters.xpCost;
    return xpMinMax
      ? `${xpMinMax[0]}-${xpMinMax[1]} ${i18n.t("common.xp", { count: 2 })}`
      : "";
  },
);

const makeDeckXpCostFilter = (minmax: [number, number]) => {
  return (deck: DeckSummary) => {
    return (
      deck.stats.xpRequired >= minmax[0] && deck.stats.xpRequired <= minmax[1]
    );
  };
};

const makeDeckProviderFilter = (values: StorageProvider[]) => {
  return (deck: DeckSummary) => {
    return (
      !values.length ||
      values.some((val) => {
        return (
          (val === "account" && deck.source === "account") ||
          (val === "arkhamdb" && deck.source === "arkhamdb") ||
          (val === "local" && (!deck.source || deck.source === "local"))
        );
      })
    );
  };
};

const selectFilteringFunc = createSelector(
  selectDeckFilters,
  selectLookupTables,
  (filters, lookupTables) => {
    const filterFuncs = [];
    for (const filter of Object.keys(filters) as DeckFiltersKey[]) {
      switch (filter) {
        case "cards": {
          const currentFilter = filters[filter];
          if (currentFilter.length) {
            filterFuncs.push(makeDeckCardsFilter(currentFilter, lookupTables));
          }
          break;
        }

        case "faction": {
          const currentFilter = filters[filter];
          if (currentFilter.length) {
            filterFuncs.push(makeDeckFactionFilter(currentFilter));
          }
          break;
        }

        case "tags": {
          const currentFilter = filters[filter];
          if (currentFilter.length) {
            filterFuncs.push(makeDeckTagsFilter(currentFilter));
          }
          break;
        }

        case "properties": {
          const currentFilter = filters[filter];
          filterFuncs.push(
            makeDeckPropertiesFilter(currentFilter as DeckProperties),
          );
          break;
        }

        case "validity": {
          const currentFilter = filters[filter];
          if (currentFilter !== "all") {
            filterFuncs.push(makeDeckValidityFilter(currentFilter));
          }
          break;
        }

        case "xpCost": {
          const currentFilter = filters[filter];
          if (currentFilter) {
            filterFuncs.push(makeDeckXpCostFilter(currentFilter));
          }
          break;
        }

        case "provider": {
          const currentFilter = filters[filter];
          if (currentFilter) {
            filterFuncs.push(makeDeckProviderFilter(currentFilter));
          }
          break;
        }
      }
    }

    return and(filterFuncs);
  },
);

export const selectFactionsInLocalDecks = createSelector(
  selectLocalDeckSummaries,
  selectMetadata,
  (decks, metadata) => {
    if (!decks) return [];

    const factionsSet = new Set<string>();

    for (const deck of decks) {
      factionsSet.add(deck.investigatorFront.card.faction_code);
    }

    const factions = Array.from(factionsSet).map(
      (code) => metadata.factions[code],
    );

    return factions.sort(
      (a, b) =>
        FACTION_ORDER.indexOf(a.code as FactionName) -
        FACTION_ORDER.indexOf(b.code as FactionName),
    );
  },
);

export const selectTagsInLocalDecks = createSelector(
  selectLocalDeckSummaries,
  selectLocaleSortingCollator,
  (decks, collator) =>
    Array.from(new Set(decks.flatMap((deck) => deckTags(deck))))
      .sort((a, b) => collator.compare(a.toLowerCase(), b.toLowerCase()))
      .map((code) => ({ code })),
);

const selectDecksFiltered = createSelector(
  selectLocalDeckSummaries,
  selectDeckSearchTerm,
  selectSearchTextCache,
  selectFilteringFunc,
  (decks, searchTerm, searchTextCache, filterFunc) => {
    let decksToFilter: DeckSummary[];

    if (searchTerm) {
      const needle = prepareNeedle(
        searchTerm,
        MATCHING_MAX_TOKEN_DISTANCE_DECKS,
      );

      if (needle) {
        decksToFilter = decks.filter((deck) => {
          const text = [
            deck.name,
            displayAttribute(deck.investigatorFront.card, "name"),
          ];
          return fuzzyMatch(text, needle, searchTextCache);
        });
      } else {
        decksToFilter = decks;
      }
    } else {
      decksToFilter = decks;
    }

    const filteredDecks = decksToFilter.filter(filterFunc);
    return {
      decks: filteredDecks ?? decks,
      total: decks.length,
    };
  },
);

type SortOrder = DeckSort["order"];

const selectDecksSorting = (state: StoreState) =>
  state.settings.deckCollectionSort;

function genericSort(a: string | number, b: string | number, order: SortOrder) {
  const mod = order === "desc" ? -1 : 1;
  return a < b ? -1 * mod : a > b ? 1 * mod : 0;
}

function dateSort(a: string, b: string, order: SortOrder) {
  const mod = order === "desc" ? -1 : 1;

  return new Date(a) < new Date(b)
    ? -1 * mod
    : new Date(a) > new Date(b)
      ? 1 * mod
      : 0;
}

function makeAlphabeticalSort(order: SortOrder) {
  return (a: Pick<ResolvedDeck, "name">, b: Pick<ResolvedDeck, "name">) =>
    genericSort(a.name, b.name, order);
}

function makeDeckCreatedSort(order: SortOrder) {
  return (
    a: Pick<ResolvedDeck, "date_creation">,
    b: Pick<ResolvedDeck, "date_creation">,
  ) => dateSort(a.date_creation, b.date_creation, order);
}

function makeDeckUpdatedSort(order: SortOrder) {
  return (
    a: Pick<ResolvedDeck, "date_update">,
    b: Pick<ResolvedDeck, "date_update">,
  ) => dateSort(a.date_update, b.date_update, order);
}

function makeXPSort(order: SortOrder) {
  return (
    a: { stats: { xpRequired: number } },
    b: { stats: { xpRequired: number } },
  ) => genericSort(a.stats.xpRequired, b.stats.xpRequired, order);
}

const selectDecksSortingFunc = createSelector(
  selectDecksSorting,
  (sortingInfo) => {
    switch (sortingInfo.criteria) {
      case "alphabetical": {
        return makeAlphabeticalSort(sortingInfo.order);
      }
      case "date_updated": {
        return makeDeckUpdatedSort(sortingInfo.order);
      }
      case "xp": {
        return makeXPSort(sortingInfo.order);
      }
      case "date_created": {
        return makeDeckCreatedSort(sortingInfo.order);
      }
      default: {
        return makeDeckUpdatedSort(sortingInfo.order);
      }
    }
  },
);

type OrderedEntry = DeckEntry | FolderEntry;

// `ancestors` lists the expanded folders that contain the entry, outermost first.
export type DecklistEntry = (OrderedEntry | FolderEndEntry) & {
  ancestors: Folder[];
};

// Range [start, end) of the decks in `deckOrder` that the entry contains.
type DeckOrderRange = [number, number];

type DeckEntry = {
  deck: DeckSummary;
  deckRange: DeckOrderRange;
  depth: number;
  folder?: Folder;
  key: string;
  type: "deck";
};

type FolderEntry = {
  count: number;
  deckRange: DeckOrderRange;
  depth: number;
  expanded: boolean;
  folder: Folder;
  key: string;
  type: "folder";
};

// Closes an expanded folder that shows at least one entry.
type FolderEndEntry = {
  folder: Folder;
  key: string;
  type: "folder-end";
};

export type FolderTreeItem = { depth: number; folder: Folder };

export const selectFolderHierarchy = createSelector(
  (state: StoreState) => state.data.folders,
  selectLocaleSortingCollator,
  (storedFolders, collator) => {
    const folders: Record<string, Folder> = {
      ...storedFolders,
      [ARCHIVE_FOLDER_ID]: createArchiveFolder(),
    };

    const childrenByParentId: Record<string, Folder[]> = {};
    for (const folder of Object.values(folders)) {
      const parentId =
        folder.parent_id && folders[folder.parent_id] ? folder.parent_id : "";
      childrenByParentId[parentId] ??= [];
      childrenByParentId[parentId].push(folder);
    }

    for (const children of Object.values(childrenByParentId)) {
      children.sort((a, b) => collator.compare(a.name, b.name));
    }

    return { folders, childrenByParentId };
  },
);

export const selectFolderTree = createSelector(
  selectFolderHierarchy,
  ({ childrenByParentId }) => {
    const tree: FolderTreeItem[] = [];
    const visitedFolderIds = new Set<string>();

    const traverse = (parentId: string, depth: number) => {
      for (const folder of childrenByParentId[parentId] ?? []) {
        if (visitedFolderIds.has(folder.id)) continue;
        visitedFolderIds.add(folder.id);

        tree.push({ depth, folder });
        traverse(folder.id, depth + 1);
      }
    };

    traverse("", 0);
    return tree;
  },
);

// Build the fully expanded list so deck order and ranges are independent of visibility.
const selectOrderedDeckCollection = createSelector(
  selectDecksFiltered,
  selectDecksSortingFunc,
  selectFolderHierarchy,
  (state: StoreState) => state.data.deckFolders,
  selectDeckFolderLookup,
  (filteredDecks, sorting, hierarchy, deckFolders, getDeckFolderId) => {
    const { folders, childrenByParentId } = hierarchy;
    // Archive is always a move target, but only shown in the collection when in use.
    const showArchive =
      !!childrenByParentId[ARCHIVE_FOLDER_ID] ||
      Object.values(deckFolders).includes(ARCHIVE_FOLDER_ID);
    const decksByFolderId: Record<string, DeckSummary[]> = {};
    const uncategorizedDecks: DeckSummary[] = [];

    for (const deck of filteredDecks.decks) {
      const folderId = getDeckFolderId(deck.id);
      const folder = folderId ? folders[folderId] : undefined;

      if (folder) {
        decksByFolderId[folder.id] ??= [];
        decksByFolderId[folder.id].push(deck);
      } else {
        uncategorizedDecks.push(deck);
      }
    }

    const entries: OrderedEntry[] = [];
    const deckOrder: DeckSummary["id"][] = [];
    const visitedFolderIds = new Set<string>();

    const appendDeck = (deck: DeckSummary, depth: number, folder?: Folder) => {
      deckOrder.push(deck.id);
      entries.push({
        deck,
        deckRange: [deckOrder.length - 1, deckOrder.length],
        depth,
        folder,
        key: `deck:${deck.id}`,
        type: "deck",
      });
    };

    const appendFolder = (folder: Folder, depth: number) => {
      if (visitedFolderIds.has(folder.id)) return;
      visitedFolderIds.add(folder.id);

      const entry: FolderEntry = {
        count: 0,
        deckRange: [deckOrder.length, deckOrder.length],
        expanded: true,
        folder,
        depth,
        key: `folder:${folder.id}`,
        type: "folder",
      };
      entries.push(entry);

      for (const child of childrenByParentId[folder.id] ?? []) {
        appendFolder(child, depth + 1);
      }

      const decks = decksByFolderId[folder.id] ?? [];
      for (const deck of decks.sort(sorting)) {
        appendDeck(deck, depth + 1, folder);
      }

      entry.deckRange[1] = deckOrder.length;
      entry.count = deckOrder.length - entry.deckRange[0];
    };

    for (const folder of childrenByParentId[""] ?? []) {
      if (folder.id === ARCHIVE_FOLDER_ID && !showArchive) continue;
      appendFolder(folder, 0);
    }

    for (const deck of uncategorizedDecks.sort(sorting)) {
      appendDeck(deck, 0);
    }

    return {
      deckOrder,
      entries,
      total: filteredDecks.total,
      deckCount: filteredDecks.decks.length,
    };
  },
);

export function selectDeckOrder(state: StoreState) {
  return selectOrderedDeckCollection(state).deckOrder;
}

export const selectDecksDisplayList = createSelector(
  selectOrderedDeckCollection,
  (state: StoreState) => state.deckCollection.expandedFolders,
  (ordered, expandedFolders) => {
    const entries: DecklistEntry[] = [];
    const openFolders: FolderEntry[] = [];
    let collapsedDepth = Infinity;

    const closeFoldersFrom = (depth: number) => {
      let open = openFolders.at(-1);

      for (; open && open.depth >= depth; open = openFolders.at(-1)) {
        openFolders.pop();

        // An expanded folder without visible content needs no closing entry.
        if (entries.at(-1)?.key === open.key) continue;

        entries.push({
          ancestors: openFolders.map(({ folder }) => folder),
          folder: open.folder,
          key: `folder-end:${open.folder.id}`,
          type: "folder-end",
        });
      }
    };

    for (const entry of ordered.entries) {
      if (entry.depth > collapsedDepth) continue;

      closeFoldersFrom(entry.depth);

      const ancestors = openFolders.map(({ folder }) => folder);

      if (entry.type === "folder" && !expandedFolders[entry.folder.id]) {
        entries.push({ ...entry, ancestors, expanded: false });
        collapsedDepth = entry.depth;
      } else {
        entries.push({ ...entry, ancestors });
        collapsedDepth = Infinity;
        if (entry.type === "folder") openFolders.push(entry);
      }
    }

    closeFoldersFrom(0);

    return { ...ordered, entries };
  },
);

const selectDeckFactionChanges = createSelector(
  selectDeckFilters,
  (filters) => {
    const factionFilters = filters.faction;
    if (!factionFilters.length) return "";
    return factionFilters.join(` ${i18n.t("common.or")} `);
  },
);

export const selectProviderChanges = createSelector(
  selectDeckFilters,
  (filters) => {
    const providerFilters = filters.provider;
    if (!providerFilters.length) return "";

    return providerFilters
      .map((val) => formatProviderName(val))
      .join(` ${i18n.t("common.or")} `);
  },
);

export const selectDeckFilterChanges = createSelector(
  selectCardsChanges,
  selectXpCostChanges,
  selectDeckPropertiesChanges,
  selectTagsChanges,
  selectDeckFactionChanges,
  selectProviderChanges,
  (...changes) => changes.some((c) => c),
);

export function selectDeckRangeSelectionState(
  state: StoreState,
  range?: DeckOrderRange,
) {
  const deckOrder = selectDeckOrder(state);
  const { deckIds } = state.deckCollection.selection;

  const ids = range ? deckOrder.slice(range[0], range[1]) : deckOrder;
  const selectedCount = ids.filter((id) => deckIds[id]).length;

  if (!selectedCount) return "unchecked";
  return selectedCount === ids.length ? "checked" : "indeterminate";
}

export const selectDeckSelection = createSelector(
  selectDeckOrder,
  selectLocalDeckSummaries,
  (state: StoreState) => state.deckCollection.selection.deckIds,
  (deckOrder, decks, deckIds) => {
    const visible = deckOrder.filter((id) => deckIds[id]);
    const visibleIds = new Set(visible);

    const hidden = decks
      .filter((deck) => deckIds[deck.id] && !visibleIds.has(deck.id))
      .map((deck) => deck.id);

    return { visible, hidden };
  },
);

export const selectSelectedDeckIds = createSelector(
  selectDeckSelection,
  ({ visible, hidden }) => [...visible, ...hidden],
);
