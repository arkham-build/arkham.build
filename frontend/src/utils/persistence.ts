import { update } from "idb-keyval";

const REQUESTED_KEY = "deckbuilder-persistence-requested";

let checked = false;

export async function requestPersistenceOnce() {
  if (checked) return;
  checked = true;

  try {
    const storage = navigator.storage;
    if (!storage?.persist || (await storage.persisted?.())) return;

    // Record the attempt in one transaction so only one tab can ask.
    let firstRequest = false;
    await update<boolean>(REQUESTED_KEY, (requested) => {
      firstRequest = !requested;
      return true;
    });

    if (firstRequest) await storage.persist();
  } catch {
    // The browser can block the request. The data is already saved.
  }
}
