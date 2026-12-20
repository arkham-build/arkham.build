import { CircleIcon, FilterIcon } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "@/store";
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
import { DeckSelectionToggle } from "./deck-collection-selection";
import { DeckProviderFilter } from "./deck-provider-filter";
import { DeckSortingOptions } from "./deck-sorting-options";
import { DeckTagsFilter } from "./deck-tags-filter";
import { DeckXPCostFilter } from "./deck-xp-cost-filter";
import { MQ_FLOATING_SIDEBAR } from "@/utils/constants";

type Props = {
  filteredCount: number;
  totalCount: number;
};

export function DeckCollectionFilters(props: Props) {
  const { filteredCount, totalCount } = props;
  const { t } = useTranslation();

  const hasChanges = useStore(selectDeckFilterChanges);

  const addFilter = useStore((state) => state.addDecksFilter);

  const isNarrow = useMedia(MQ_FLOATING_SIDEBAR);

  const onSearchChange = (value: string) => {
    addFilter("search", value);
  };
  const searchRef = useRef<HTMLInputElement>(null);
  const searchValue = useStore(selectDeckSearchTerm);

  const factionOptions = useStore(selectFactionsInLocalDecks);
  const selectedFactions = useStore(selectDeckFactionFilter);
  const onFactionFilterChange = (value: string[]) => {
    addFilter("faction", value);
  };

  return (
    <section
      className={css["filters-wrap"]}
      data-testid="deck-filters-container"
    >
      <div className={css["search-container"]}>
        <SearchInput
          data-testid="deck-search-input"
          id="deck-search-input"
          inputClassName={css["search-input"]}
          label={t("deck_collection.search_placeholder")}
          onValueChange={onSearchChange}
          placeholder={t("deck_collection.search_placeholder")}
          ref={searchRef}
          value={searchValue}
          className={css["search-outer"]}
        />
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
              {factionOptions.length > 1 && (
                <FactionToggle
                  options={factionOptions}
                  value={selectedFactions}
                  onValueChange={onFactionFilterChange}
                />
              )}
              <DeckCardsFilter />
              <DeckTagsFilter />
              <DeckXPCostFilter />
              <DeckProviderFilter />
              <DeckPropertiesFilter />
            </Scroller>
          </PopoverContent>
        </Popover>
      </div>
      <DeckSortingOptions filteredCount={filteredCount} totalCount={totalCount}>
        <DeckSelectionToggle />
      </DeckSortingOptions>
    </section>
  );
}
