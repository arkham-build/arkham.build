import type { Card } from "@arkham-build/shared";
import { useEffect, useState } from "react";
import { CenterLayout } from "@/layouts/center-layout";
import { useStore } from "@/store";
import {
  selectActiveListSearch,
  selectListCards,
} from "@/store/selectors/lists";
import { selectActiveList, selectMetadata } from "@/store/selectors/shared";
import { assert } from "@/utils/assert";
import { useHotkey } from "@/utils/use-hotkey";
import { CardPackQuantity } from "../card-pack-quantity";
import { Footer } from "../footer";
import { useResolvedDeck } from "../resolved-deck-context";
import { CardGrid } from "./card-grid";
import { CardGridGrouped } from "./card-grid-grouped";
import { CardList } from "./card-list";
import css from "./card-list-container.module.css";
import { CardlistCount } from "./card-list-count";
import { CardListNav } from "./card-list-nav";
import { CardSearch, type CardSearchProps } from "./card-search";
import { PreviewCardsEmptyState } from "./preview-cards-empty-state";
import { Scroller } from "../ui/scroller";
import type { CardListProps } from "./types";

const LIST_SCAN_MAX_COLUMNS_KEY = "list-scan-max-columns";
const LIST_SCAN_MAX_COLUMNS_MIN = 1;
const LIST_SCAN_MAX_COLUMNS_MAX = 6;
const LIST_SCAN_MAX_COLUMNS_DEFAULT = 6;

interface Props extends CardListProps {
  ref?: React.Ref<HTMLDivElement>;
  replacementContent?: React.ReactNode;
  searchProps?: Pick<
    CardSearchProps,
    "hideFlags" | "onValueChange" | "slotFlagsEnd"
  >;
  topContent?: React.ReactNode;
  hasPreviewContent?: boolean;
}

export function CardListContainer(props: Props) {
  const {
    className,
    hasPreviewContent,
    replacementContent,
    searchProps,
    showPackQuantities,
    slotLeft,
    slotRight,
    targetDeck,
    topContent,
    ref,
    ...rest
  } = props;

  const ctx = useResolvedDeck();

  const search = useStore(selectActiveListSearch);
  const showPreviews = useStore((state) => state.settings.showPreviews);
  const metadata = useStore(selectMetadata);
  const data = useStore((state) =>
    selectListCards(state, ctx.resolvedDeck, targetDeck, showPackQuantities),
  );

  const setCardModalConfig = useStore((state) => state.setCardModalConfig);

  useEffect(() => {
    setCardModalConfig({ listOrder: data?.cards.map((c) => c.code) });

    return () => {
      setCardModalConfig({ listOrder: undefined });
    };
  }, [data?.cards, setCardModalConfig]);

  const list = useStore(selectActiveList);
  assert(list, "No active list found");
  const listDisplay = list.display;
  const getListCardProps = showPackQuantities
    ? (card: Card) => {
        const listCardProps = rest.getListCardProps?.(card);
        const renderCardNameExtra = listCardProps?.renderCardNameExtra;
        const quantity = data?.packQuantities?.[card.code] ?? card.quantity;

        return {
          ...listCardProps,
          renderCardNameExtra: (card: Card, deckQuantity?: number) => (
            <>
              {renderCardNameExtra?.(card, deckQuantity)}
              <CardPackQuantity quantity={quantity} />
            </>
          ),
        };
      }
    : rest.getListCardProps;

  const toggleListDefaultFlipped = useStore(
    (state) => state.toggleListDefaultFlipped,
  );
  useHotkey("f", toggleListDefaultFlipped);

  const [scanMaxColumns, setScanMaxColumns] = useState(
    getInitialScanMaxColumns,
  );

  const onScanMaxColumnsChange = (value: number) => {
    const clamped = clampScanMaxColumns(value);
    setScanMaxColumns(clamped);
    localStorage.setItem(LIST_SCAN_MAX_COLUMNS_KEY, String(clamped));
  };

  const onSelectGroup = (evt: React.ChangeEvent<HTMLSelectElement>) => {
    const customEvent = new CustomEvent("list-select-group", {
      detail: evt.target.value,
    });
    window.dispatchEvent(customEvent);
  };

  const onKeyboardNavigate = (evt: React.KeyboardEvent) => {
    if (
      evt.key === "ArrowDown" ||
      evt.key === "ArrowUp" ||
      evt.key === "Enter" ||
      evt.key === "Escape"
    ) {
      evt.preventDefault();

      const customEvent = new CustomEvent("list-keyboard-navigate", {
        detail: evt.key,
      });

      window.dispatchEvent(customEvent);

      if (evt.key === "Escape" && evt.target instanceof HTMLElement) {
        evt.target.blur();
      }
    }
  };

  const showPreviewPlaceholder =
    data && hasPreviewContent && !showPreviews && data.cards.length === 0;

  return (
    <CenterLayout
      className={className}
      mainClassName={css["main"]}
      ref={ref}
      top={
        <>
          {topContent}
          <CardSearch
            {...searchProps}
            key={list?.key}
            onInputKeyDown={onKeyboardNavigate}
            slotLeft={slotLeft}
            slotRight={slotRight}
            slotFlags={<CardlistCount data={data} />}
          />
        </>
      }
    >
      <div className={css["container"]}>
        {replacementContent ? (
          <Scroller bleed className={css["replacement"]}>
            {replacementContent}
          </Scroller>
        ) : (
          <>
            <CardListNav
              deck={ctx.resolvedDeck}
              data={data}
              metadata={metadata}
              onScanMaxColumnsChange={onScanMaxColumnsChange}
              onSelectGroup={onSelectGroup}
              scanMaxColumns={scanMaxColumns}
              viewMode={listDisplay.viewMode}
            />
            {showPreviewPlaceholder ? (
              <PreviewCardsEmptyState />
            ) : (
              data && (
                <>
                  {listDisplay.viewMode === "scans" && (
                    <CardGrid
                      {...rest}
                      data={data}
                      defaultFlipped={list.defaultFlipped}
                      getListCardProps={getListCardProps}
                      listDisplay={listDisplay}
                      metadata={metadata}
                      resolvedDeck={ctx.resolvedDeck}
                      scanMaxColumns={scanMaxColumns}
                      search={search}
                    />
                  )}
                  {listDisplay.viewMode === "scans-grouped" && (
                    <CardGridGrouped
                      {...rest}
                      data={data}
                      defaultFlipped={list.defaultFlipped}
                      getListCardProps={getListCardProps}
                      listDisplay={listDisplay}
                      metadata={metadata}
                      resolvedDeck={ctx.resolvedDeck}
                      scanMaxColumns={scanMaxColumns}
                      search={search}
                    />
                  )}
                  {listDisplay.viewMode !== "scans" &&
                    listDisplay.viewMode !== "scans-grouped" && (
                      <CardList
                        {...rest}
                        data={data}
                        getListCardProps={getListCardProps}
                        listDisplay={listDisplay}
                        metadata={metadata}
                        resolvedDeck={ctx.resolvedDeck}
                        search={search}
                      />
                    )}
                </>
              )
            )}
          </>
        )}
        {!replacementContent && <Footer className={css["footer"]} />}
      </div>
    </CenterLayout>
  );
}

function getInitialScanMaxColumns() {
  return clampScanMaxColumns(
    localStorage.getItem(LIST_SCAN_MAX_COLUMNS_KEY)
      ? Number(localStorage.getItem(LIST_SCAN_MAX_COLUMNS_KEY))
      : LIST_SCAN_MAX_COLUMNS_DEFAULT,
  );
}

function clampScanMaxColumns(value: number) {
  if (!Number.isInteger(value)) return LIST_SCAN_MAX_COLUMNS_DEFAULT;
  return Math.min(
    LIST_SCAN_MAX_COLUMNS_MAX,
    Math.max(LIST_SCAN_MAX_COLUMNS_MIN, value),
  );
}
