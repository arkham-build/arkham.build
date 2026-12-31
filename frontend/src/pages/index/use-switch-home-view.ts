import type { Settings } from "@arkham-build/shared";
import { useLocation } from "wouter";
import { useSaveSettings } from "@/pages/settings/use-save-settings";
import { useStore } from "@/store";

export function useSwitchHomeView(homeView: Settings["homeView"]) {
  const [, navigate] = useLocation();
  const settings = useStore((state) => state.settings);
  const { saveSettings } = useSaveSettings({
    settings: { ...settings, homeView },
  });

  return async () => {
    await saveSettings();
    navigate("/");
  };
}
