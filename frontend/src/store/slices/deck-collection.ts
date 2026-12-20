import type { StateCreator } from "zustand";
import type { StoreState } from ".";
import { selectDecksDisplayList } from "../selectors/deck-collection";
import type {
  DeckCollectionSlice,
  DeckCollectionState,
} from "./deck-collection.types";

function getInitialUIState(): DeckCollectionState {
  return {
    expandedFolders: {},
    filters: {
      cards: [],
      faction: [],
      properties: {
        parallel: false,
      },
      provider: [],
      search: "",
      tags: [],
      validity: "all",
      xpCost: undefined,
    },
    open: {
      cards: false,
      properties: true,
      provider: true,
      tags: false,
      validity: false,
      xpCost: false,
    },
    selection: { active: false, anchor: undefined, deckIds: {} },
    sort: {
      criteria: "date_updated",
      order: "desc",
    },
  };
}

function withFilteredSelection(
  state: StoreState,
  deckCollection: DeckCollectionState,
): Pick<StoreState, "deckCollection"> {
  const { selection } = deckCollection;
  const { deckOrder } = selectDecksDisplayList({ ...state, deckCollection });

  const deckIds: Record<string, true> = {};
  for (const id of deckOrder) {
    if (selection.deckIds[id]) deckIds[id] = true;
  }

  return {
    deckCollection: { ...deckCollection, selection: { ...selection, deckIds } },
  };
}

export const createDeckCollectionSlice: StateCreator<
  StoreState,
  [],
  [],
  DeckCollectionSlice
> = (set) => ({
  deckCollection: getInitialUIState(),
  addDecksFilter(type, value) {
    set((state) => {
      const filterValues = structuredClone(state.deckCollection.filters);
      filterValues[type] = value;

      return withFilteredSelection(state, {
        ...state.deckCollection,
        filters: filterValues,
      });
    });
  },

  setDeckFilterOpen(filter, value) {
    set((state) => ({
      deckCollection: {
        ...state.deckCollection,
        open: { ...state.deckCollection.open, [filter]: value },
      },
    }));
  },

  setDeckSort(payload) {
    set((state) => ({
      deckCollection: {
        ...state.deckCollection,
        sort: {
          ...state.deckCollection.sort,
          ...payload,
        },
      },
    }));
  },

  resetDeckFilter(filter) {
    set((state) => {
      const initialState = getInitialUIState().filters[filter];
      return withFilteredSelection(state, {
        ...state.deckCollection,
        open: { ...state.deckCollection.open },
        filters: { ...state.deckCollection.filters, [filter]: initialState },
      });
    });
  },

  setDeckSelectionActive(active) {
    set((state) => ({
      deckCollection: {
        ...state.deckCollection,
        selection: { active, anchor: undefined, deckIds: {} },
      },
    }));
  },

  setAllDecksSelected(selected) {
    set((state) => {
      const { deckOrder } = selectDecksDisplayList(state);

      const deckIds: Record<string, true> = {};
      if (selected) {
        for (const id of deckOrder) deckIds[id] = true;
      }

      return {
        deckCollection: {
          ...state.deckCollection,
          selection: {
            ...state.deckCollection.selection,
            anchor: undefined,
            deckIds,
          },
        },
      };
    });
  },

  setEntrySelected(entry, selected, extendRange) {
    set((state) => {
      const { selection } = state.deckCollection;
      const { deckOrder, entries } = selectDecksDisplayList(state);

      const range = entry.deckRange;
      const anchorRange =
        (extendRange &&
          entries.find(({ key }) => key === selection.anchor)?.deckRange) ||
        range;

      const start = Math.min(range[0], anchorRange[0]);
      const end = Math.max(range[1], anchorRange[1]);

      const deckIds = { ...selection.deckIds };
      for (const id of deckOrder.slice(start, end)) {
        if (selected) deckIds[id] = true;
        else delete deckIds[id];
      }

      return {
        deckCollection: {
          ...state.deckCollection,
          selection: { ...selection, anchor: entry.key, deckIds },
        },
      };
    });
  },

  toggleFolderExpanded(folderId) {
    set((state) => {
      const current = state.deckCollection.expandedFolders?.[folderId] ?? false;

      return {
        deckCollection: {
          ...state.deckCollection,
          expandedFolders: {
            ...state.deckCollection.expandedFolders,
            [folderId]: !current,
          },
        },
      };
    });
  },
});
