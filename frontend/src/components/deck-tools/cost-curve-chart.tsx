import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { MouseHandlerDataParam } from "recharts";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartableData } from "@/store/lib/deck-charts";
import { range } from "@/utils/range";
import type { ChartSelection } from "./chart-cards";
import { axisTick, CHART_HEIGHT, chartColors } from "./chart-theme";
import { ChartTooltip } from "./chart-tooltip";
import css from "./deck-tools.module.css";

type CostPoint = ChartableData[number];

type Props = {
  costs: number[];
  data: ChartableData;
  total: number;
  onSelect?: (selection: ChartSelection) => void;
};

export function CostCurveChart({ costs, data, total, onSelect }: Props) {
  const { i18n, t } = useTranslation();

  const max = Math.max(...data.filter((x) => x).map((tick) => tick?.x ?? 0));

  const normalizedData = range(0, max + 1).map((cost) => {
    return data.find(({ x }) => x === cost) ?? { x: cost, y: 0 };
  });

  const costStats = calculateCostStats(costs);

  return (
    <div className={css["chart-container"]}>
      <h4 className={css["chart-title"]}>{t("deck.tools.resource_costs")}</h4>
      {costStats ? (
        <div className={css["cost-summary"]}>
          <span>{t("deck.tools.costed", { count: costs.length, total })}</span>
          <span aria-hidden="true">·</span>
          <span>
            {t("deck.tools.average_cost", {
              cost: formatCost(i18n.language, costStats.average),
            })}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {t("deck.tools.median_cost", {
              cost: formatMedianCost(i18n.language, costStats.median),
            })}
          </span>
        </div>
      ) : null}
      <BarChart<CostPoint>
        data={normalizedData}
        width="100%"
        height={CHART_HEIGHT}
        responsive
        className={css["interactive-chart"]}
        onClick={({
          activeTooltipIndex,
          isTooltipActive,
        }: MouseHandlerDataParam) => {
          if (!isTooltipActive || activeTooltipIndex == null) return;
          const point = normalizedData[Number(activeTooltipIndex)];
          if (point) {
            onSelect?.({
              type: "cost",
              value: point.x,
              title: formatTooltip(t, point),
            });
          }
        }}
        margin={{ left: 5, bottom: 5, right: 5, top: 5 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis<CostPoint, number>
          dataKey="x"
          height="auto"
          tickFormatter={formatDomainTickLabels}
          tick={axisTick}
          label={{
            value: t("deck.tools.resource_cost"),
            position: "insideBottom",
          }}
        />
        <YAxis<CostPoint, number>
          allowDecimals={false}
          tick={axisTick}
          label={{
            value: t("deck.tools.cards"),
            angle: -90,
            position: "insideLeft",
          }}
        />
        <Tooltip
          content={
            <ChartTooltip<CostPoint> formatter={(d) => formatTooltip(t, d)} />
          }
          isAnimationActive={false}
        />
        <Bar<CostPoint, number>
          dataKey="y"
          fill={chartColors.primary}
          activeBar={{ fill: chartColors.primaryHover }}
          isAnimationActive={false}
        />
      </BarChart>
    </div>
  );
}

function calculateCostStats(costs: number[]) {
  if (!costs.length) return;

  const sortedCosts = [...costs].sort((a, b) => a - b);
  const total = sortedCosts.reduce((sum, cost) => sum + cost, 0);
  const middle = Math.floor(sortedCosts.length / 2);

  const median =
    sortedCosts.length % 2 === 0
      ? {
          lower: sortedCosts[middle - 1],
          upper: sortedCosts[middle],
        }
      : {
          lower: sortedCosts[middle],
          upper: sortedCosts[middle],
        };

  return {
    average: total / sortedCosts.length,
    median,
  };
}

function formatMedianCost(
  language: string,
  median: { lower: number; upper: number },
) {
  const lower = formatCost(language, median.lower);
  const upper = formatCost(language, median.upper);
  return lower === upper ? lower : `${lower}–${upper}`;
}

function formatCost(language: string, cost: number) {
  return new Intl.NumberFormat(language, {
    maximumFractionDigits: 1,
  }).format(cost);
}

function formatDomainTickLabels(value: number) {
  return value === 7 ? "7+" : value.toString();
}

function formatTooltip(t: TFunction, { x, y }: CostPoint) {
  return t("deck.tools.resource_cost_tooltip", {
    count: y,
    cost: `${x}${x === 7 ? "+" : ""}`,
    cards: t("common.card", { count: y }),
  });
}
