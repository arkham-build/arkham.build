import { useTranslation } from "react-i18next";
import type { Coded } from "@/store/lib/types";
import { cx } from "@/utils/cx";
import type { MultiselectFilter } from "@/store/slices/lists.types";
import css from "./faction-toggle.module.css";
import { FactionIconFancy } from "./icons/faction-icon-fancy";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";

type Props = {
  className?: string;
  disabled?: boolean;
  full?: boolean;
  options: Coded[];
  value: MultiselectFilter;
  onValueChange: (value: string[]) => void;
};

export function FactionToggle(props: Props) {
  const {
    className,
    disabled,
    full = true,
    options,
    value,
    onValueChange,
  } = props;
  const { t } = useTranslation();

  return (
    <ToggleGroup
      className={cx(css["toggle"], className)}
      data-testid="filters-faction"
      disabled={disabled}
      full={full}
      icons
      onValueChange={onValueChange}
      type="multiple"
      value={value}
    >
      {options.map((faction) => (
        <ToggleGroupItem
          className={css[`color-active-${faction.code}`]}
          data-testid={`filters-faction-${faction.code}`}
          key={faction.code}
          tooltip={t(`common.factions.${faction.code}`)}
          value={faction.code}
        >
          <FactionIconFancy code={faction.code} />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
