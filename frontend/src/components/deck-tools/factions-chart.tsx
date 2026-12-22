import type { FactionName } from "@arkham-build/shared";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { PieSectorShapeProps } from "recharts";
import { Pie, PieChart, Sector, Tooltip } from "recharts";
import type { ChartableData } from "@/store/lib/deck-charts";
import type { ChartSelection } from "./chart-cards";
import { CHART_HEIGHT, chartColors } from "./chart-theme";
import { ChartTooltip } from "./chart-tooltip";
import css from "./deck-tools.module.css";

type FactionPoint = ChartableData<FactionName>[number];

type Props = {
  data: ChartableData<FactionName>;
  onSelect?: (selection: ChartSelection) => void;
};

export function FactionsChart({ data, onSelect }: Props) {
  const { t } = useTranslation();

  const normalizedData = data.filter((tick) => tick.y !== 0);

  return (
    <div className={css["chart-container"]}>
      <h4 className={css["chart-title"]}>{t("deck.tools.factions")}</h4>
      <PieChart<FactionPoint> width="100%" height={CHART_HEIGHT} responsive>
        <Pie<FactionPoint, FactionName | number>
          data={normalizedData}
          className={css["interactive-chart"]}
          onClick={(_, index) => {
            const point = normalizedData[index];
            if (point) {
              onSelect?.({
                type: "faction",
                value: point.x,
                title: formatTooltip(t, point),
              });
            }
          }}
          dataKey="y"
          nameKey="x"
          cx="50%"
          cy="50%"
          outerRadius="90%"
          stroke={chartColors.pieStroke}
          strokeWidth={3}
          label={renderFactionLabel}
          labelLine={false}
          isAnimationActive={false}
          shape={renderFactionSector}
        />
        <Tooltip
          content={
            <ChartTooltip<FactionPoint>
              formatter={(d) => formatTooltip(t, d)}
            />
          }
          isAnimationActive={false}
        />
      </PieChart>
    </div>
  );
}

function renderFactionSector(props: PieSectorShapeProps) {
  const faction = props.payload?.x as FactionName | undefined;
  const fill = faction
    ? `var(--${faction === "neutral" ? "text" : "color"}-${faction})`
    : "var(--text)";
  return (
    <Sector
      {...props}
      fill={props.isActive ? `color-mix(in srgb, ${fill}, white 10%)` : fill}
      outerRadius={(props.outerRadius ?? 0) + (props.isActive ? 4 : 0)}
    />
  );
}

function renderFactionLabel(props: {
  cx?: number;
  cy?: number;
  midAngle?: number;
  outerRadius?: number;
  payload?: { x: FactionName };
}) {
  const { cx = 0, cy = 0, midAngle = 0, outerRadius = 0, payload } = props;
  if (!payload) return null;

  const RADIAN = Math.PI / 180;
  const radius = outerRadius + 16;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  const size = 24;

  return (
    <foreignObject x={x - size / 2} y={y - size / 2} width={size} height={size}>
      <i
        className={`icon-${payload.x} fg-${payload.x}`}
        style={{ fontSize: "24px" }}
      />
    </foreignObject>
  );
}

function formatTooltip(t: TFunction, { x: faction, y: count }: FactionPoint) {
  return t("deck.tools.factions_tooltip", {
    count,
    faction: t(`common.factions.${faction}`),
    cards: t("common.card", { count }),
  });
}
