import { useTranslation } from "react-i18next";
import { useStore } from "@/store";
import {
  groupLimitedSlotOccupation,
  UNLIMITED_ACCESS_KEY,
} from "@/store/lib/limited-access";
import { selectLimitedSlotOccupation } from "@/store/selectors/decks";
import { useHotkey } from "@/utils/use-hotkey";
import { Checkbox } from "../ui/checkbox";
import { CheckboxGroup } from "../ui/checkboxgroup";
import { HotkeyTooltip } from "../ui/hotkey";
import { LimitCounter } from "../ui/limit-counter";
import type { FilterProps } from "./filters.types";
import { FilterContainer } from "./primitives/filter-container";
import css from "./limited-access-filter.module.css";
import { useActiveFilter, useFilter } from "./primitives/filter-hooks";

export function LimitedAccessFilter({ id, resolvedDeck }: FilterProps) {
  const { t } = useTranslation();

  const { filter, changes } = useActiveFilter(id, "limited_access");
  const { onReset, onOpenChange, onChange, locked } = useFilter(id);

  const showUnusable = useStore((state) => state.ui.showUnusableCards);
  const setShowUnusable = useStore((state) => state.setShowUnusableCards);

  const limitedSlots = useStore((state) =>
    resolvedDeck ? selectLimitedSlotOccupation(state, resolvedDeck) : undefined,
  );

  const groups = groupLimitedSlotOccupation(
    limitedSlots,
    resolvedDeck?.investigatorBack.card.deck_options,
  );

  const isShown = (key: string) => filter.value[key] !== false;

  const onToggleAll = () => {
    const showAll = groups.some((group) => !isShown(group.key));
    onChange(
      Object.fromEntries(groups.map((group) => [group.key, showAll] as const)),
    );
  };

  const onResetAll = () => {
    onReset();
    setShowUnusable(false);
  };

  useHotkey("alt+a", onToggleAll);

  useHotkey("alt+u", () => setShowUnusable(!showUnusable));

  const accessDisabled = locked || showUnusable;

  const limitedCheckboxes = groups.map(({ key, label, limit, total }, idx) => (
    <Checkbox
      checked={isShown(key)}
      className={css["option"]}
      disabled={accessDisabled}
      id={`limited-access-${idx}`}
      key={key}
      label={
        <span className={css["option-label"]}>
          <span>{label}</span>
          <LimitCounter
            limit={limit}
            variant={total > limit ? "error" : "neutral"}
            value={total}
          />
        </span>
      }
      onCheckedChange={(val) => onChange({ [key]: !!val })}
    />
  ));

  return (
    <FilterContainer
      className={css["container"]}
      changes={[changes, showUnusable && t("filters.limited_access.unusable")]
        .filter(Boolean)
        .join(", ")}
      locked={locked}
      nonCollapsibleContent={
        !filter.open &&
        !!groups.length && (
          <div className={css["shortcut"]}>
            <CheckboxGroup>{limitedCheckboxes}</CheckboxGroup>
          </div>
        )
      }
      onOpenChange={onOpenChange}
      onReset={onResetAll}
      open={filter.open}
      title={t("filters.limited_access.title")}
    >
      <CheckboxGroup>
        {!!groups.length && (
          <Checkbox
            checked={isShown(UNLIMITED_ACCESS_KEY)}
            disabled={accessDisabled}
            id="limited-access-unlimited"
            label={t("filters.limited_access.unlimited")}
            onCheckedChange={(val) =>
              onChange({ [UNLIMITED_ACCESS_KEY]: !!val })
            }
          />
        )}
        {filter.open && limitedCheckboxes}
        <HotkeyTooltip
          keybind="alt+u"
          description={t("lists.actions.show_unusable_cards")}
        >
          <Checkbox
            checked={showUnusable}
            id="show-unusable-cards"
            label={t("filters.limited_access.unusable")}
            onCheckedChange={setShowUnusable}
          />
        </HotkeyTooltip>
      </CheckboxGroup>
    </FilterContainer>
  );
}
