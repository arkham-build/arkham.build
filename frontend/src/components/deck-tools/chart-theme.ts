import type { RechartsTheme } from "recharts";

const textStyle = {
  fontFamily: "var(--font-family-ui)",
  fontSize: 12,
  fill: "var(--text)",
};

export const CHART_HEIGHT = 360;

export const axisTick = { fill: textStyle.fill };

export const chartTheme = {
  typography: textStyle,
  label: { style: textStyle },
  axis: { stroke: "var(--palette-2)", strokeWidth: 2 },
  grid: {
    stroke: "var(--palette-3)",
    strokeWidth: 1,
    strokeDasharray: "5 10",
  },
  cursor: { fill: "var(--palette-2)", fillOpacity: 0.3 },
  graphicalItems: [],
} satisfies RechartsTheme;

export const chartColors = {
  primary: "var(--color-primary)",
  primaryHover: "var(--color-primary-hover)",
  pieStroke: "var(--palette-0)",
} as const;
