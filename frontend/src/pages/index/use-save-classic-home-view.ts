import { useSaveSettings } from "@/pages/settings/use-save-settings";
import { useStore } from "@/store";

export function useSaveClassicHomeView() {
  const settings = useStore((state) => state.settings);
  const { saveSettings } = useSaveSettings({
    settings: { ...settings, homeView: "classic" },
  });

  return saveSettings;
}
