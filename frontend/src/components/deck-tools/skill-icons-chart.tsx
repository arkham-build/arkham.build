import type { SkillIcon } from "@arkham-build/shared";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { MouseHandlerDataParam } from "recharts";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  Tooltip,
} from "recharts";
import type { ChartableData } from "@/store/lib/deck-charts";
import { SkillIconFancy } from "../icons/skill-icon-fancy";
import type { ChartSelection } from "./chart-cards";
import { CHART_HEIGHT, chartColors } from "./chart-theme";
import { ChartTooltip } from "./chart-tooltip";
import css from "./deck-tools.module.css";

type SkillPoint = ChartableData<SkillIcon>[number];

type Props = {
  data: ChartableData<SkillIcon>;
  onSelect?: (selection: ChartSelection) => void;
};

export function SkillIconsChart({ data, onSelect }: Props) {
  const { t } = useTranslation();

  return (
    <div className={css["chart-container"]}>
      <h4 className={css["chart-title"]}>{t("deck.tools.skill_icons")}</h4>
      <RadarChart<SkillPoint>
        data={data}
        className={css["interactive-chart"]}
        onClick={({
          activeTooltipIndex,
          isTooltipActive,
        }: MouseHandlerDataParam) => {
          if (!isTooltipActive || activeTooltipIndex == null) return;
          const point = data[Number(activeTooltipIndex)];
          if (point) {
            onSelect?.({
              type: "skill",
              value: point.x,
              title: formatTooltip(t, point),
            });
          }
        }}
        width="100%"
        height={CHART_HEIGHT}
        cx="50%"
        cy="50%"
        outerRadius="90%"
        responsive
      >
        <PolarGrid />
        <PolarAngleAxis<SkillPoint, SkillIcon>
          dataKey="x"
          tick={<SkillIconTick />}
        />
        <PolarRadiusAxis<SkillPoint, number>
          tick={false}
          axisLine={false}
          domain={[0, "auto"]}
        />
        <Radar<SkillPoint, number>
          dataKey="y"
          stroke={chartColors.primary}
          strokeWidth={2}
          fill={chartColors.primary}
          fillOpacity={0.15}
          dot={{ r: 2, fill: chartColors.primary }}
          isAnimationActive={false}
        />
        <Tooltip
          isAnimationActive={false}
          cursor={false}
          content={
            <ChartTooltip<SkillPoint> formatter={(d) => formatTooltip(t, d)} />
          }
        />
      </RadarChart>
    </div>
  );
}

function SkillIconTick(props: {
  x?: number;
  y?: number;
  payload?: { value: string };
}) {
  const { x, y, payload } = props;
  const skill = payload?.value?.replace("skill_", "") ?? "wild";
  const size = 24;

  return (
    <foreignObject
      x={(x ?? 0) - size / 2}
      y={(y ?? 0) - size / 2}
      width={size}
      height={size}
    >
      <SkillIconFancy skill={skill} className={css["skill-icon-label"]} />
    </foreignObject>
  );
}

function formatTooltip(t: TFunction, { x, y: count }: SkillPoint) {
  const skill = x.replace("skill_", "");

  return t("deck.tools.skill_icons_tooltip", {
    count,
    skill: t(`common.skill.${skill}`),
    icons: t("common.icon", { count }),
  });
}
