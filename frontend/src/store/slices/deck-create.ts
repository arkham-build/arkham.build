import type { StorageProvider } from "@arkham-build/shared";
import type { StateCreator } from "zustand";
import { assert } from "@/utils/assert";
import { displayAttribute } from "@/utils/card-utils";
import { environments } from "@/utils/environments";
import { getDefaultDeckName } from "../lib/deck-factory";
import { selectMetadata, selectSettingsTabooId } from "../selectors/shared";
import type { StoreState } from ".";
import type { CardSet, DeckCreateSlice } from "./deck-create.types";

export const createDeckCreateSlice: StateCreator<
  StoreState,
  [],
  [],
  DeckCreateSlice
> = (set) => ({
  deckCreate: undefined,

  initCreate(code: string, initialInvestigatorChoice?: string) {
    set((state) => {
      const metadata = selectMetadata(state);
      const settings = state.settings;

      const investigator = metadata.cards[code];
      assert(
        investigator && investigator.type_code === "investigator",
        "Deck configure must be initialized with an investigator card.",
      );

      const choice = initialInvestigatorChoice
        ? metadata.cards[initialInvestigatorChoice]
        : undefined;

      if (initialInvestigatorChoice) {
        assert(
          choice && choice.type_code === "investigator",
          "Deck configure must be initialized with an investigator card.",
        );

        assert(
          choice.real_name === investigator.real_name,
          "Parallel investigator must have the same real name as the investigator.",
        );
      }

      const provider = getAvailableDeckCreateProvider(
        state,
        settings.defaultStorageProvider,
      );

      // Apply current environment packs if default environment is set to "current"
      const cardPool =
        settings.defaultEnvironment === "current"
          ? environments.current()
          : undefined;

      return {
        deckCreate: {
          extraCardQuantities: {},
          investigatorBackCode: choice ? choice.code : investigator.code,
          investigatorCode: investigator.code,
          investigatorFrontCode: choice ? choice.code : investigator.code,
          provider,
          selections: {},
          sets: ["requiredCards"],
          tabooSetId: selectSettingsTabooId(settings, metadata),
          applyUltimatumOfChaos: false,
          applyStarterDeck: false,
          title: getDefaultDeckName(
            displayAttribute(investigator, "name"),
            investigator.faction_code,
          ),
          cardPool,
        },
      };
    });
  },

  resetCreate() {
    set({
      deckCreate: undefined,
    });
  },

  deckCreateSetTitle(value: string) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");

      return {
        deckCreate: {
          ...state.deckCreate,
          title: value,
        },
      };
    });
  },

  deckCreateSetApplyUltimatumOfChaos(value: boolean) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");

      return {
        deckCreate: {
          ...state.deckCreate,
          applyUltimatumOfChaos: value,
        },
      };
    });
  },

  deckCreateSetApplyStarterDeck(value: boolean) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");

      return {
        deckCreate: {
          ...state.deckCreate,
          applyStarterDeck: value,
        },
      };
    });
  },

  deckCreateSetTabooSet(value: number | undefined) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");

      return {
        deckCreate: {
          ...state.deckCreate,
          tabooSetId: value,
        },
      };
    });
  },

  deckCreateSetInvestigatorCode(value: string, side?: "front" | "back") {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");

      if (!side) {
        return {
          deckCreate: {
            ...state.deckCreate,
            investigatorCode: value,
            investigatorFrontCode: value,
            investigatorBackCode: value,
            applyStarterDeck: false,
          },
        };
      }

      const path =
        side === "front" ? "investigatorFrontCode" : "investigatorBackCode";

      return {
        deckCreate: {
          ...state.deckCreate,
          [path]: value,
          applyStarterDeck:
            side === "back" ? false : state.deckCreate.applyStarterDeck,
        },
      };
    });
  },

  deckCreateSetSelection(key, value) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");

      return {
        deckCreate: {
          ...state.deckCreate,
          selections: {
            ...state.deckCreate.selections,
            [key]: value,
          },
        },
      };
    });
  },

  deckCreateToggleCardSet(value) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");
      assert(isCardSet(value), "Invalid card set value.");

      const nextSets: CardSet[] = state.deckCreate.sets.filter((set) => {
        const mutuallyExclusive =
          (set === "advanced" && value === "requiredCards") ||
          (set === "requiredCards" && value === "advanced");

        return !mutuallyExclusive;
      });

      return {
        deckCreate: {
          ...state.deckCreate,
          sets: nextSets.includes(value)
            ? nextSets.filter((set) => set !== value)
            : [...nextSets, value],
        },
      };
    });
  },

  deckCreateChangeExtraCardQuantity(card, quantity) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");

      const currentQuantity =
        state.deckCreate.extraCardQuantities[card.code] ?? card.quantity;

      return {
        deckCreate: {
          ...state.deckCreate,
          extraCardQuantities: {
            ...state.deckCreate.extraCardQuantities,
            [card.code]: currentQuantity + quantity,
          },
        },
      };
    });
  },
  deckCreateSetCardPool(value) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");
      return {
        deckCreate: {
          ...state.deckCreate,
          cardPool: value,
        },
      };
    });
  },
  deckCreateSetSealed(sealed) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");
      return {
        deckCreate: {
          ...state.deckCreate,
          sealed,
        },
      };
    });
  },
  deckCreateSetProvider(provider) {
    set((state) => {
      assert(state.deckCreate, "DeckCreate slice must be initialized.");
      return {
        deckCreate: {
          ...state.deckCreate,
          provider,
        },
      };
    });
  },
});

function getAvailableDeckCreateProvider(
  state: StoreState,
  _provider: StorageProvider, // XXX: when arkhamdb is stable again
): StorageProvider {
  return state.auth.status === "authenticated" ? "account" : "local";
}

function isCardSet(value: string): value is CardSet {
  return (
    value === "requiredCards" || value === "advanced" || value === "replacement"
  );
}
