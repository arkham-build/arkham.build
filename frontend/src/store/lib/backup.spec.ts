import { beforeAll, describe, expect, it } from "vitest";
import type { StoreApi } from "zustand";
import { getMockStore } from "@/test/get-mock-store";
import { VERSION } from "../persist/storage";
import type { StoreState } from "../slices";
import { prepareBackup } from "./backup";

describe("prepareBackup()", () => {
  let store: StoreApi<StoreState>;

  beforeAll(async () => {
    store = await getMockStore();
  });

  it("creates a backup file", () => {
    const backup = prepareBackup(store.getState());
    const parsed = JSON.parse(backup);
    expect(parsed.version).toEqual(VERSION);
    expect(parsed.data.data).toBeDefined();
    expect(parsed.data.metadata).not.toBeDefined();
  });
});
