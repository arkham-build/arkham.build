import { type Settings, SettingsSchema } from "@arkham-build/shared";
import * as z from "zod/mini";
import { FONT_SIZE_RANGE } from "@/utils/constants";

const STORAGE_KEY = "deckbuilder-startup-preferences";

const StartupPreferencesSchema = z.object({
  homeView: SettingsSchema.shape.homeView,
  fontSize: z
    .number()
    .check(z.minimum(FONT_SIZE_RANGE.min), z.maximum(FONT_SIZE_RANGE.max)),
});

export function readStartupPreferences() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return undefined;
    return StartupPreferencesSchema.safeParse(JSON.parse(stored)).data;
  } catch {
    return undefined;
  }
}

export function saveStartupPreferences({ homeView, fontSize }: Settings) {
  try {
    const value = JSON.stringify({ homeView, fontSize });
    if (localStorage.getItem(STORAGE_KEY) !== value) {
      localStorage.setItem(STORAGE_KEY, value);
    }
  } catch {
    // The app can still load the settings from IndexedDB.
  }
}
