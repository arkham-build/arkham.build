import { useState } from "react";
import * as z from "zod/mini";
import i18n from "@/utils/i18n";
import { useMedia } from "./use-media";

const DEFAULT_THEME = "dark";

const themeSchema = z.enum([
  "dark",
  "light",
  "dark-high-contrast",
  "light-high-contrast",
  "system",
]);
type Theme = z.infer<typeof themeSchema>;

const THEME_COLORS: Record<Exclude<Theme, "system">, string> = {
  dark: "#2e3440",
  light: "#fafafa",
  "dark-high-contrast": "#10151d",
  "light-high-contrast": "#ffffff",
};

export function getAvailableThemes(): Record<Theme, string> {
  return {
    dark: i18n.t("settings.display.theme_dark"),
    light: i18n.t("settings.display.theme_light"),
    "dark-high-contrast": i18n.t("settings.display.theme_dark_high_contrast"),
    "light-high-contrast": i18n.t("settings.display.theme_light_high_contrast"),
    system: i18n.t("settings.display.theme_system"),
  };
}

export function getColorThemePreference() {
  const pref = localStorage.getItem("color-scheme-preference");
  return themeSchema.safeParse(pref).data ?? DEFAULT_THEME;
}

export function applyColorTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;

  const themeColors = document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );

  for (const themeColor of themeColors) {
    const mediaTheme = themeColor.media.includes("dark") ? "dark" : "light";
    const resolvedTheme = theme === "system" ? mediaTheme : theme;
    themeColor.content = THEME_COLORS[resolvedTheme];
  }
}

export function useColorThemeManager() {
  const [currentTheme, setCurrentTheme] = useState(getColorThemePreference);

  const updateColorScheme = (value: string) => {
    const nextTheme = themeSchema.safeParse(value).data ?? DEFAULT_THEME;
    setCurrentTheme(nextTheme);
    localStorage.setItem("color-scheme-preference", nextTheme);
    applyColorTheme(nextTheme);
  };

  return [currentTheme, updateColorScheme] as const;
}

export function useResolvedColorTheme() {
  const [currentTheme] = useColorThemeManager();

  const isDarkMode = useMedia("(prefers-color-scheme: dark)");

  if (currentTheme === "system") {
    return isDarkMode ? "dark" : "light";
  }

  return currentTheme === "dark" || currentTheme === "dark-high-contrast"
    ? "dark"
    : "light";
}
