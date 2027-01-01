import { type Deck, type Id, randomId } from "@arkham-build/shared";
import type { StateCreator } from "zustand";
import { assert } from "@/utils/assert";
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import i18n from "@/utils/i18n";
import { duplicateAdapter } from "../lib/deck-crud";
import { formatDeckImport, parseDeckJson } from "../lib/deck-io";
import { dehydrate, type DehydrateOptions } from "../persist";
import { selectDeckHistoryIdsLookup } from "../selectors/decks";
import type { HttpClient } from "../services/http-client";
import { importDeck } from "../services/requests/public-decks";
import type { StoreState } from ".";
import type { DataSlice } from "./data.types";

function getInitialDataState() {
  return {
    data: {
      decks: {},
      history: {},
      folders: {},
      deckFolders: {},
    },
  };
}

export const createDataSlice: StateCreator<StoreState, [], [], DataSlice> = (
  set,
  get,
) => ({
  ...getInitialDataState(),

  async importDeck(client, input) {
    const { data, type } = await importDeck(client, input);

    set((state) => {
      const deck = formatDeckImport(state, data, type);
      return {
        data: {
          ...state.data,
          decks: {
            ...state.data.decks,
            [deck.id]: deck,
          },
          history: {
            ...state.data.history,
            [deck.id]: [],
          },
        },
      };
    });

    await dehydrate(get(), "app", { requestPersistence: true });
  },

  async importDecks(decks) {
    if (!decks.length) return;

    get().cacheFanMadeContent(decks);

    const formatted = decks.map((deck) =>
      formatDeckImport(get(), deck, "deck"),
    );

    set((state) => ({
      data: {
        ...state.data,
        decks: {
          ...state.data.decks,
          ...formatted.reduce<Record<Id, Deck>>((acc, deck) => {
            acc[deck.id] = deck;
            return acc;
          }, {}),
        },
        history: {
          ...state.data.history,
          ...formatted.reduce<Record<Id, string[]>>((acc, deck) => {
            acc[deck.id] = [];
            return acc;
          }, {}),
        },
      },
    }));

    await dehydrate(get(), "app", { requestPersistence: true });
  },

  async importFromFiles(files) {
    const decks = await Promise.all(files.map(parseDeckFile));
    await get().importDecks(decks);
  },

  async duplicateDeck(id, options) {
    const newDeck = duplicateAdapter.format(get(), id, options);

    set((prev) => ({
      data: {
        ...prev.data,
        decks: {
          ...prev.data.decks,
          [newDeck.id]: newDeck,
        },
        history: {
          ...prev.data.history,
          [newDeck.id]: [],
        },
      },
    }));

    await dehydrate(get(), "app", { requestPersistence: true });

    return newDeck.id;
  },

  async moveDecksToNewFolder(client, deckIds, folder) {
    const id = randomId();

    set((state) =>
      assignDecksToFolder(
        state,
        { ...state.data.folders, [id]: { ...folder, id } },
        deckIds,
        id,
      ),
    );

    await persistFolderState(get, client, { requestPersistence: true });

    return id;
  },

  async updateFolder(client, folderId, changes) {
    set((state) => {
      const folder = assertEditableFolder(state, folderId);

      return {
        data: {
          ...state.data,
          folders: {
            ...state.data.folders,
            [folderId]: { ...folder, ...changes },
          },
        },
      };
    });

    await persistFolderState(get, client, { requestPersistence: true });
  },

  async deleteFolder(client, folderId) {
    set((state) => {
      const deleted = assertEditableFolder(state, folderId);

      const folders = { ...state.data.folders };
      delete folders[folderId];

      for (const [id, folder] of Object.entries(folders)) {
        if (folder.parent_id === folderId) {
          folders[id] = { ...folder, parent_id: deleted.parent_id };
        }
      }

      const deckFolders = { ...state.data.deckFolders };
      for (const [deckId, id] of Object.entries(deckFolders)) {
        if (id !== folderId) continue;
        if (deleted.parent_id) deckFolders[deckId] = deleted.parent_id;
        else delete deckFolders[deckId];
      }

      return { data: { ...state.data, folders, deckFolders } };
    });

    await persistFolderState(get, client);
  },

  async setDecksFolder(client, deckIds, folderId) {
    set((state) =>
      assignDecksToFolder(state, state.data.folders, deckIds, folderId),
    );

    await persistFolderState(get, client, { requestPersistence: true });
  },

  async removeDeckFromFolder(client, deckId) {
    await get().setDecksFolder(client, [deckId], null);
  },
});

export function createArchiveFolder() {
  return {
    id: ARCHIVE_FOLDER_ID,
    name: i18n.t("deck_collection.archive"),
    icon: "lucide://archive",
  };
}

function assertEditableFolder(state: StoreState, folderId: string) {
  assert(folderId !== ARCHIVE_FOLDER_ID, "Cannot change the archive folder.");

  const folder = state.data.folders[folderId];
  assert(folder, `Folder ${folderId} does not exist.`);

  return folder;
}

function assignDecksToFolder(
  state: StoreState,
  folders: StoreState["data"]["folders"],
  deckIds: Id[],
  folderId: string | null,
): Pick<StoreState, "data"> {
  if (folderId != null && folderId !== ARCHIVE_FOLDER_ID) {
    assert(folders[folderId], `Folder ${folderId} does not exist.`);
  }

  const deckFolders = { ...state.data.deckFolders };
  const getHistoryIds = selectDeckHistoryIdsLookup(state);

  for (const deckId of deckIds) {
    const historyIds = getHistoryIds(deckId);
    for (const id of historyIds) delete deckFolders[id];

    const rootId = historyIds.at(-1);
    if (folderId != null && rootId != null) deckFolders[rootId] = folderId;
  }

  return {
    data: {
      ...state.data,
      folders:
        folderId === ARCHIVE_FOLDER_ID && !folders[ARCHIVE_FOLDER_ID]
          ? { ...folders, [ARCHIVE_FOLDER_ID]: createArchiveFolder() }
          : folders,
      deckFolders,
    },
  };
}

async function persistFolderState(
  get: () => StoreState,
  client: HttpClient | undefined,
  options?: DehydrateOptions,
) {
  const state = get();
  if (state.auth.status !== "authenticated") {
    await dehydrate(state, "app", options);
    return;
  }

  assert(client, "Cannot sync folders without a client.");

  await Promise.all([
    state.saveFolders(client),
    dehydrate(state, "app", options),
  ]);
}

async function parseDeckFile(file: File): Promise<Deck> {
  try {
    return parseDeckJson(await file.text());
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error";
    throw new Error(`Could not import "${file.name}": ${reason}`, {
      cause: error,
    });
  }
}
