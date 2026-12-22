import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { createFileDatabase, dropFileDatabase } from "./test-database.ts";

beforeAll(createFileDatabase);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

afterAll(dropFileDatabase);
