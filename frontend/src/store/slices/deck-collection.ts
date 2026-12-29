import type { StateCreator } from "zustand";
import type { StoreState } from ".";
import {
  selectDeckOrder,
  selectDecksDisplayList,
} from "../selectors/deck-collection";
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
    selection: { anchor: undefined, deckIds: {} },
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

      return {
        deckCollection: {
          ...state.deckCollection,
          filters: filterValues,
        },
      };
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

  resetDeckFilter(filter) {
    set((state) => {
      const initialState = getInitialUIState().filters[filter];
      return {
        deckCollection: {
          ...state.deckCollection,
          open: { ...state.deckCollection.open },
          filters: { ...state.deckCollection.filters, [filter]: initialState },
        },
      };
    });
  },

  resetDeckFilters() {
    set((state) => ({
      deckCollection: {
        ...state.deckCollection,
        filters: {
          ...getInitialUIState().filters,
          search: state.deckCollection.filters.search,
        },
      },
    }));
  },

  clearDeckSelection() {
    set((state) => ({
      deckCollection: {
        ...state.deckCollection,
        selection: { anchor: undefined, deckIds: {} },
      },
    }));
  },

  setAllDecksSelected(selected) {
    set((state) => {
      const deckOrder = selectDeckOrder(state);

      const deckIds = { ...state.deckCollection.selection.deckIds };
      for (const id of deckOrder) {
        if (selected) deckIds[id] = true;
        else delete deckIds[id];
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

  setEntrySelected(entryKey, selected, extendRange) {
    set((state) => {
      const { selection } = state.deckCollection;
      const { deckOrder, entries } = selectDecksDisplayList(state);

      const findRange = (key?: string) => {
        const entry = entries.find((e) => e.key === key);
        return entry && entry.type !== "folder-end"
          ? entry.deckRange
          : undefined;
      };

      const range = findRange(entryKey);
      if (!range) return state;

      const anchorRange = (extendRange && findRange(selection.anchor)) || range;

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
          selection: { ...selection, anchor: entryKey, deckIds },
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
