import type { Settings } from "@arkham-build/shared";
import { useSaveSettings } from "@/pages/settings/use-save-settings";
import { useStore } from "@/store";

export function useSaveHomeView(homeView: Settings["homeView"]) {
  const settings = useStore((state) => state.settings);
  const { saveSettings } = useSaveSettings({
    settings: { ...settings, homeView },
  });

  return saveSettings;
}
