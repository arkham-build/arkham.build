import type { DeckSort } from "@arkham-build/shared";
import { ArrowDownNarrowWideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSaveSettingsMutation } from "@/queries/mutations/settings";
import { useStore } from "@/store";
import { cx } from "@/utils/cx";
import { Select } from "../ui/select";
import css from "./deck-sorting-options.module.css";

type Props = {
  disabled?: boolean;
  filteredCount: number;
  totalCount: number;
};

export function DeckSortingOptions(props: Props) {
  const { disabled, filteredCount, totalCount } = props;
  const { t } = useTranslation();

  const settings = useStore((state) => state.settings);
  const saveSettingsMutation = useSaveSettingsMutation();

  const sortingOptions: {
    label: string;
    sorting: DeckSort;
  }[] = [
    {
      label: t("deck_collection.sorting.date_updated"),
      sorting: { order: "desc", criteria: "date_updated" },
    },
    {
      label: t("deck_collection.sorting.date_created"),
      sorting: { order: "desc", criteria: "date_created" },
    },
    {
      label: t("deck_collection.sorting.alphabetical_asc"),
      sorting: { order: "asc", criteria: "alphabetical" },
    },
    {
      label: t("deck_collection.sorting.alphabetical_desc"),
      sorting: { order: "desc", criteria: "alphabetical" },
    },
    {
      label: t("deck_collection.sorting.xp_desc"),
      sorting: { order: "desc", criteria: "xp" },
    },
    {
      label: t("deck_collection.sorting.xp_asc"),
      sorting: { order: "asc", criteria: "xp" },
    },
  ];

  const handleValueChange = (evt: React.ChangeEvent<HTMLSelectElement>) => {
    const option = sortingOptions.find(
      ({ sorting }) => formatDeckSortOption(sorting) === evt.target.value,
    );

    if (!option) return;

    saveSettingsMutation
      .mutateAsync({
        settings: { ...settings, deckCollectionSort: option.sorting },
        opts: { keepListState: true },
      })
      .catch(console.error);
  };

  const diff = totalCount - filteredCount;

  return (
    <div className={css["options-container"]}>
      <p className={css["results-label"]}>
        {!disabled && (
          <>
            {t("deck_collection.count", { count: filteredCount })}
            {diff > 0 && (
              <em>{t("deck_collection.count_hidden", { count: diff })}</em>
            )}
          </>
        )}
      </p>
      <div className={cx(css["options-input"], disabled && css["disabled"])}>
        <ArrowDownNarrowWideIcon />
        <Select
          emptyLabel="Sort by"
          variant="compressed"
          data-testid="deck-sorting-options"
          disabled={disabled}
          name="sorting-options"
          onChange={handleValueChange}
          required
          value={formatDeckSortOption(settings.deckCollectionSort)}
          options={sortingOptions.map((option) => {
            return {
              value: formatDeckSortOption(option.sorting),
              label: option.label,
            };
          })}
        />
      </div>
    </div>
  );
}

function formatDeckSortOption(option: DeckSort) {
  return `${option.criteria}|${option.order}`;
}
