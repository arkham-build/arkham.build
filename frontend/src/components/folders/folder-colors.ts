export const DEFAULT_FOLDER_COLOR = "var(--nord-1)";

// Grays from the app theme, then the Tailwind CSS 4.1 palette, shades 300 to 500.
export const FOLDER_COLORS = [
  [
    { label: "palette-3", value: "var(--nord-4)" },
    { label: "palette-2", value: "var(--nord-3)" },
    { label: "palette-1", value: DEFAULT_FOLDER_COLOR },
  ],
  [
    { label: "red-300", value: "oklch(80.8% 0.114 19.571)" },
    { label: "red-400", value: "oklch(70.4% 0.191 22.216)" },
    { label: "red-500", value: "oklch(63.7% 0.237 25.331)" },
  ],
  [
    { label: "orange-300", value: "oklch(83.7% 0.128 66.29)" },
    { label: "orange-400", value: "oklch(75% 0.183 55.934)" },
    { label: "orange-500", value: "oklch(70.5% 0.213 47.604)" },
  ],
  [
    { label: "amber-300", value: "oklch(87.9% 0.169 91.605)" },
    { label: "amber-400", value: "oklch(82.8% 0.189 84.429)" },
    { label: "amber-500", value: "oklch(76.9% 0.188 70.08)" },
  ],
  [
    { label: "yellow-300", value: "oklch(90.5% 0.182 98.111)" },
    { label: "yellow-400", value: "oklch(85.2% 0.199 91.936)" },
    { label: "yellow-500", value: "oklch(79.5% 0.184 86.047)" },
  ],
  [
    { label: "lime-300", value: "oklch(89.7% 0.196 126.665)" },
    { label: "lime-400", value: "oklch(84.1% 0.238 128.85)" },
    { label: "lime-500", value: "oklch(76.8% 0.233 130.85)" },
  ],
  [
    { label: "green-300", value: "oklch(87.1% 0.15 154.449)" },
    { label: "green-400", value: "oklch(79.2% 0.209 151.711)" },
    { label: "green-500", value: "oklch(72.3% 0.219 149.579)" },
  ],
  [
    { label: "emerald-300", value: "oklch(84.5% 0.143 164.978)" },
    { label: "emerald-400", value: "oklch(76.5% 0.177 163.223)" },
    { label: "emerald-500", value: "oklch(69.6% 0.17 162.48)" },
  ],
  [
    { label: "teal-300", value: "oklch(85.5% 0.138 181.071)" },
    { label: "teal-400", value: "oklch(77.7% 0.152 181.912)" },
    { label: "teal-500", value: "oklch(70.4% 0.14 182.503)" },
  ],
  [
    { label: "cyan-300", value: "oklch(86.5% 0.127 207.078)" },
    { label: "cyan-400", value: "oklch(78.9% 0.154 211.53)" },
    { label: "cyan-500", value: "oklch(71.5% 0.143 215.221)" },
  ],
  [
    { label: "sky-300", value: "oklch(82.8% 0.111 230.318)" },
    { label: "sky-400", value: "oklch(74.6% 0.16 232.661)" },
    { label: "sky-500", value: "oklch(68.5% 0.169 237.323)" },
  ],
  [
    { label: "blue-300", value: "oklch(80.9% 0.105 251.813)" },
    { label: "blue-400", value: "oklch(70.7% 0.165 254.624)" },
    { label: "blue-500", value: "oklch(62.3% 0.214 259.815)" },
  ],
  [
    { label: "indigo-300", value: "oklch(78.5% 0.115 274.713)" },
    { label: "indigo-400", value: "oklch(67.3% 0.182 276.935)" },
    { label: "indigo-500", value: "oklch(58.5% 0.233 277.117)" },
  ],
  [
    { label: "violet-300", value: "oklch(81.1% 0.111 293.571)" },
    { label: "violet-400", value: "oklch(70.2% 0.183 293.541)" },
    { label: "violet-500", value: "oklch(60.6% 0.25 292.717)" },
  ],
  [
    { label: "purple-300", value: "oklch(82.7% 0.119 306.383)" },
    { label: "purple-400", value: "oklch(71.4% 0.203 305.504)" },
    { label: "purple-500", value: "oklch(62.7% 0.265 303.9)" },
  ],
  [
    { label: "fuchsia-300", value: "oklch(83.3% 0.145 321.434)" },
    { label: "fuchsia-400", value: "oklch(74% 0.238 322.16)" },
    { label: "fuchsia-500", value: "oklch(66.7% 0.295 322.15)" },
  ],
  [
    { label: "pink-300", value: "oklch(82.3% 0.12 346.018)" },
    { label: "pink-400", value: "oklch(71.8% 0.202 349.761)" },
    { label: "pink-500", value: "oklch(65.6% 0.241 354.308)" },
  ],
  [
    { label: "rose-300", value: "oklch(81% 0.117 11.638)" },
    { label: "rose-400", value: "oklch(71.2% 0.194 13.428)" },
    { label: "rose-500", value: "oklch(64.5% 0.246 16.439)" },
  ],
] as const;
