import type { StorageProvider } from "@arkham-build/shared";

export type DeckProperties = Record<DeckPropertyName, string | boolean>;

type DeckFiltersType = {
  cards: string[];
  xpCost: RangeMinMax;
  faction: string[];
  properties: DeckProperties;
  provider: StorageProvider[];
  search: string;
  tags: string[];
  validity: DeckValidity;
};

export type RangeMinMax = undefined | [number, number];
export type DeckValidity = "valid" | "invalid" | "all";

export type DeckFiltersKey = keyof DeckFiltersType;
type DeckFiltersValue<P extends DeckFiltersKey> = DeckFiltersType[P];

type CollapsibleFilter = Exclude<DeckFiltersKey, "faction" | "search">;

type DeckSelection = {
  anchor: string | undefined;
  deckIds: Record<string, true>;
};

export type DeckCollectionState = {
  expandedFolders: Record<string, boolean>;
  filters: DeckFiltersType;
  open: Record<CollapsibleFilter, boolean>;
  selection: DeckSelection;
};

export type DeckCollectionSlice = {
  deckCollection: DeckCollectionState;

  addDecksFilter<F extends DeckFiltersKey, T extends DeckFiltersValue<F>>(
    type: F,
    value: T,
  ): void;
  clearDeckSelection(): void;
  resetDeckFilter(filter: DeckFiltersKey): void;
  resetDeckFilters(): void;
  setAllDecksSelected(selected: boolean): void;
  setDeckFilterOpen(filter: CollapsibleFilter, status: boolean): void;
  setEntrySelected(
    entryKey: string,
    selected: boolean,
    extendRange: boolean,
  ): void;
  toggleFolderExpanded(folderId: string): void;
};

export type DeckPropertyName = "parallel";
