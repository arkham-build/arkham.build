import { tryEnablePersistence } from "@/utils/persistence";
import { time, timeEnd } from "@/utils/time";
import type { StoreState } from "../slices";
import { migrate } from "./migrate";
import { saveStartupPreferences } from "./startup-preferences";
import { makeStorageAdapter, VERSION } from "./storage";
import { TabSync } from "./tab-sync";

type AppState = Pick<
  StoreState,
  "app" | "auth" | "cardTags" | "data" | "settings" | "sync" | "fanMadeData"
>;

type StorageType = "app" | "edits" | "metadata";

type EditsState = Pick<StoreState, "deckEdits">;

type MetadataState = Pick<StoreState, "metadata">;

export const tabSync = new TabSync();

const metadataStorage = makeStorageAdapter<MetadataState>(
  "deckbuilder-metadata",
  (state) => ({
    metadata: state.metadata,
    starterDecks: state.starterDecks,
  }),
);

export const appStorage = makeStorageAdapter<AppState>(
  "deckbuilder-app",
  (state) => ({
    app: state.app,
    auth: state.auth,
    cardTags: state.cardTags,
    fanMadeData: state.fanMadeData,
    data: state.data,
    settings: state.settings,
    sync: state.sync,
  }),
);

const editsStorage = makeStorageAdapter<EditsState>(
  "deckbuilder-edits",
  (state) => ({
    deckEdits: state.deckEdits,
  }),
);

export async function hydrate() {
  const [metadataState, appState, editsState] = await Promise.all([
    metadataStorage.get(),
    appStorage.get(),
    editsStorage.get(),
  ]);

  if (!metadataState && !appState && !editsState) {
    return undefined;
  }

  const version = Math.min(
    metadataState?.version ?? VERSION,
    appState?.version ?? VERSION,
    editsState?.version ?? VERSION,
  );

  let state: Partial<StoreState> = {
    ...metadataState?.state,
    ...appState?.state,
    ...editsState?.state,
  };

  if (version !== VERSION) {
    state = migrate(state, version);
    await Promise.all([
      metadataStorage.set(state),
      appStorage.set(state),
      editsStorage.set(state),
    ]);
  }

  return state;
}

export async function dehydrate(
  state: StoreState,
  ...types: ("all" | StorageType)[]
) {
  time("dehydration");

  // Only ask for persistence when saving app data
  if (types.includes("app")) {
    void tryEnablePersistence()?.catch(console.error);
  }

  try {
    const partials = await Promise.all(
      types.reduce(
        (acc, t) => {
          if (t === "all" || t === "app") {
            acc.push(appStorage.set(state));
          }

          if (t === "all" || t === "edits") {
            acc.push(editsStorage.set(state));
          }

          if (t === "all" || t === "metadata") {
            acc.push(metadataStorage.set(state));
          }

          return acc;
        },
        [] as Promise<Partial<StoreState>>[],
      ),
    );

    const changes: Partial<StoreState> = Object.assign({}, ...partials);
    if (changes.settings) saveStartupPreferences(changes.settings);

    try {
      tabSync.send(changes);
    } catch (err) {
      console.error("[tab-sync] failed:", err);
    }

    timeEnd("dehydration");
  } catch (err) {
    timeEnd("dehydration");
    throw err;
  }
}
