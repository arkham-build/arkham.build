import { useTranslation } from "react-i18next";
import type { CardTypeFilter as CardTypeFilterType } from "@/store/slices/lists.types";
import { useHotkey } from "@/utils/use-hotkey";
import { HotkeyTooltip } from "../ui/hotkey";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";
import type { FilterProps } from "./filters.types";
import { useActiveFilter, useFilter } from "./primitives/filter-hooks";

export function CardTypeFilter(props: FilterProps & { className?: string }) {
  const { className, id } = props;

  const { filter } = useActiveFilter(id, "card_type");
  const { onChange, locked } = useFilter(id);

  const onToggle = (value: CardTypeFilterType) => {
    onChange(value === filter.value ? "" : value);
  };

  useHotkey("alt+p", () => onToggle("player"));
  useHotkey("alt+c", () => onToggle("encounter"));

  return (
    <CardTypeToggle
      className={className}
      disabled={locked}
      hotkeys
      onValueChange={onToggle}
      value={filter.value}
    />
  );
}

type CardTypeToggleProps = {
  className?: string;
  disabled?: boolean;
  full?: boolean;
  hotkeys?: boolean;
  longLabels?: boolean;
  value: CardTypeFilterType;
  onValueChange: (value: CardTypeFilterType) => void;
};

export function CardTypeToggle(props: CardTypeToggleProps) {
  const {
    className,
    disabled,
    full = true,
    hotkeys,
    longLabels,
    value,
    onValueChange,
  } = props;
  const { t } = useTranslation();

  return (
    <ToggleGroup
      className={className}
      data-testid="toggle-card-type"
      disabled={disabled}
      full={full}
      onValueChange={(next) => onValueChange(next as CardTypeFilterType)}
      type="single"
      value={value || undefined}
    >
      <HotkeyTooltip
        keybind="alt+p"
        description={t("common.player_cards")}
        paused={!hotkeys}
      >
        <ToggleGroupItem data-testid="card-type-player" value="player">
          <i className="icon-per_investigator" />{" "}
          {t(longLabels ? "common.player_cards" : "common.player_cards_short")}
        </ToggleGroupItem>
      </HotkeyTooltip>
      <HotkeyTooltip
        keybind="alt+c"
        description={t("common.encounter_cards")}
        paused={!hotkeys}
      >
        <ToggleGroupItem value="encounter" data-testid="card-type-encounter">
          <i className="icon-auto_fail" />{" "}
          {t(
            longLabels
              ? "common.encounter_cards"
              : "common.encounter_cards_short",
          )}
        </ToggleGroupItem>
      </HotkeyTooltip>
    </ToggleGroup>
  );
}
