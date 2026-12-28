import type { Folder } from "@/store/slices/data.types";

export const THEME_FOLDER_COLOR = "var(--palette-1)";

function getFolderColor(folder: Folder) {
  return folder.color ?? THEME_FOLDER_COLOR;
}

export function getFolderTint(folder: Folder) {
  const color = getFolderColor(folder);
  return `light-dark(oklch(from ${color} min(l, 0.48) c h), oklch(from ${color} max(l, 0.8) c h))`;
}

export const FOLDER_COLORS = [
  { label: "gray-200", value: "#d8dee9" },
  { label: "gray-600", value: "#4c566a" },

  { label: "red-200", value: "#ffcaca" },
  { label: "red-300", value: "#ffa3a4" },
  { label: "red-400", value: "#ff6568" },

  { label: "orange-200", value: "#ffd7a8" },
  { label: "orange-300", value: "#ffb970" },
  { label: "orange-400", value: "#ff8b1f" },

  { label: "amber-200", value: "#fee685" },
  { label: "amber-300", value: "#ffd237" },
  { label: "amber-400", value: "#fabc00" },

  { label: "yellow-200", value: "#fff085" },
  { label: "yellow-300", value: "#ffe030" },
  { label: "yellow-400", value: "#f7c900" },

  { label: "lime-200", value: "#d8f999" },
  { label: "lime-300", value: "#bbf451" },
  { label: "lime-400", value: "#9de500" },

  { label: "green-200", value: "#b9f8cf" },
  { label: "green-300", value: "#7bf1a8" },
  { label: "green-400", value: "#05df72" },

  { label: "emerald-200", value: "#a4f4cf" },
  { label: "emerald-300", value: "#5ee9b5" },
  { label: "emerald-400", value: "#00d294" },

  { label: "teal-200", value: "#96f7e4" },
  { label: "teal-300", value: "#46ecd5" },
  { label: "teal-400", value: "#00d3bd" },

  { label: "cyan-200", value: "#a2f4fd" },
  { label: "cyan-300", value: "#53eafd" },
  { label: "cyan-400", value: "#00d1ec" },

  { label: "sky-200", value: "#b8e6fe" },
  { label: "sky-300", value: "#78d4ff" },
  { label: "sky-400", value: "#00bbfd" },

  { label: "blue-200", value: "#bedbff" },
  { label: "blue-300", value: "#91c5ff" },
  { label: "blue-400", value: "#56a2ff" },

  { label: "indigo-200", value: "#c7d2ff" },
  { label: "indigo-300", value: "#a4b4ff" },
  { label: "indigo-400", value: "#7d87ff" },

  { label: "violet-200", value: "#ddd6ff" },
  { label: "violet-300", value: "#c4b4ff" },
  { label: "violet-400", value: "#a686ff" },

  { label: "purple-200", value: "#e9d5ff" },
  { label: "purple-300", value: "#d8b4ff" },
  { label: "purple-400", value: "#bf7eff" },

  { label: "fuchsia-200", value: "#f6cfff" },
  { label: "fuchsia-300", value: "#f2a9ff" },
  { label: "fuchsia-400", value: "#ec6dff" },

  { label: "pink-200", value: "#fccee8" },
  { label: "pink-300", value: "#fda5d5" },
  { label: "pink-400", value: "#fb64b6" },

  { label: "rose-200", value: "#ffccd3" },
  { label: "rose-300", value: "#ffa3ae" },
  { label: "rose-400", value: "#ff6880" },
] as const;
