import { appStorage } from "../persist";
import { VERSION } from "../persist/storage";
import type { StoreState } from "../slices";

export function prepareBackup(state: StoreState) {
  const data: Partial<StoreState> = appStorage.partialize(state);
  data.metadata = undefined;
  data.sync = undefined;
  data.auth = undefined;

  const backup = JSON.stringify({
    version: VERSION,
    data,
  });

  return backup;
}
