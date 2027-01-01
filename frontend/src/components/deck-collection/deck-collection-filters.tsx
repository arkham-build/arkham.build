import { CircleIcon, FilterIcon, RotateCcwIcon } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "@/store";
import { cx } from "@/utils/cx";
import { useHotkey } from "@/utils/use-hotkey";
import {
  selectDeckFactionFilter,
  selectDeckFilterChanges,
  selectDeckSearchTerm,
  selectFactionsInLocalDecks,
} from "@/store/selectors/deck-collection";
import { useMedia } from "@/utils/use-media";
import { FactionToggle } from "../faction-toggle";
import { Button } from "../ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Scroller } from "../ui/scroller";
import { SearchInput } from "../ui/search-input";
import { DeckCardsFilter } from "./deck-cards-filter";
import css from "./deck-collection-filters.module.css";
import { DeckPropertiesFilter } from "./deck-properties-filter";
import { DeckProviderFilter } from "./deck-provider-filter";
import { DeckSortingOptions } from "./deck-sorting-options";
import { DeckTagsFilter } from "./deck-tags-filter";
import { DeckXPCostFilter } from "./deck-xp-cost-filter";
import { MQ_FLOATING_SIDEBAR } from "@/utils/constants";

type Props = {
  bindSlashKey?: boolean;
  className?: string;
  disabled?: boolean;
  filteredCount: number;
  filtersPopover?: boolean;
  totalCount: number;
};

export function DeckCollectionFilters(props: Props) {
  const {
    bindSlashKey,
    className,
    disabled,
    filteredCount,
    filtersPopover = true,
    totalCount,
  } = props;
  const { t } = useTranslation();

  const hasChanges = useStore(selectDeckFilterChanges);

  const addFilter = useStore((state) => state.addDecksFilter);

  const isNarrow = useMedia(MQ_FLOATING_SIDEBAR);

  const onSearchChange = (value: string) => {
    addFilter("search", value);
  };
  const searchRef = useRef<HTMLInputElement>(null);
  const searchValue = useStore(selectDeckSearchTerm);

  useHotkey(
    "/",
    () => {
      searchRef.current?.focus();
      searchRef.current?.select();
    },
    { disabled: !bindSlashKey || disabled },
  );

  return (
    <section
      className={cx(css["filters-wrap"], className)}
      data-testid="deck-filters-container"
    >
      <div className={cx(css["search-container"], disabled && css["disabled"])}>
        <SearchInput
          data-testid="deck-search-input"
          disabled={disabled}
          id="deck-search-input"
          inputClassName={css["search-input"]}
          keybind={bindSlashKey ? "/" : undefined}
          label={t("deck_collection.search_placeholder")}
          onValueChange={onSearchChange}
          placeholder={t("deck_collection.search_placeholder")}
          ref={searchRef}
          value={searchValue}
          className={css["search-outer"]}
        />
        {filtersPopover && (
          <Popover
            placement={isNarrow ? "bottom-end" : "right-start"}
            modal
            strategy="fixed"
          >
            <PopoverTrigger asChild>
              <Button
                className={css["expand-filters"]}
                data-testid="expand-deck-filters"
                aria-label={t("deck_collection.more_filters")}
                disabled={disabled}
                variant="bare"
              >
                {hasChanges && <CircleIcon className={css["active"]} />}
                <FilterIcon />
              </Button>
            </PopoverTrigger>
            <PopoverContent>
              <Scroller
                className={css["filters-container"]}
                data-testid="deck-filters-expanded"
                padded
                type="auto"
              >
                <DeckFilterFields />
              </Scroller>
            </PopoverContent>
          </Popover>
        )}
      </div>
      <DeckSortingOptions
        disabled={disabled}
        filteredCount={filteredCount}
        totalCount={totalCount}
      />
    </section>
  );
}

export function DeckFilterFields() {
  const { t } = useTranslation();

  const addFilter = useStore((state) => state.addDecksFilter);
  const resetFilters = useStore((state) => state.resetDeckFilters);
  const hasChanges = useStore(selectDeckFilterChanges);
  const factionOptions = useStore(selectFactionsInLocalDecks);
  const selectedFactions = useStore(selectDeckFactionFilter);

  return (
    <>
      <header className={css["header"]}>
        <h3 className={css["title"]}>{t("filters.title")}</h3>
        <Button
          data-testid="deck-filters-reset"
          disabled={!hasChanges}
          onClick={resetFilters}
          size="sm"
          variant="bare"
        >
          <RotateCcwIcon /> {t("common.reset")}
        </Button>
      </header>
      {factionOptions.length > 1 && (
        <FactionToggle
          className={css["factions"]}
          options={factionOptions}
          value={selectedFactions}
          onValueChange={(value) => addFilter("faction", value)}
        />
      )}
      <DeckCardsFilter />
      <DeckTagsFilter />
      <DeckXPCostFilter />
      <DeckProviderFilter />
      <DeckPropertiesFilter />
    </>
  );
}
