import type { DeckId } from "@arkham-build/shared";
import { useEffect, useRef, useState } from "react";
import { Virtuoso, type VirtuosoHandle } from "react-virtuoso";
import { useDeleteDeck } from "@/components/deck-display/hooks";
import { MoveDecksDialog } from "@/components/folders/move-decks-dialog";
import { useStore } from "@/store";
import {
  type DecklistEntry,
  selectDecksDisplayList,
  selectSelectedDeckIds,
} from "@/store/selectors/deck-collection";
import type { Folder } from "@/store/slices/data.types";
import { cx } from "@/utils/cx";
import { useMeasure } from "@/utils/use-measure";
import css from "./deck-collection.module.css";
import {
  CollectionEntry,
  CollectionRow,
  FolderEndRow,
} from "./deck-collection-entries";

const DECK_MIN_WIDTH_REM = 20;
const GAP_REM = 0.75;

type Props = {
  railStepRem?: number;
  scrollParent?: HTMLElement;
};

export function DeckCollectionGrid(props: Props) {
  const { railStepRem = 1, scrollParent } = props;

  const { entries } = useStore(selectDecksDisplayList);
  const selecting = useStore(
    (state) => selectSelectedDeckIds(state).length > 0,
  );
  const deleteDeck = useDeleteDeck({ redirect: false });
  const [moveDeckId, setMoveDeckId] = useState<DeckId>();

  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const filters = useStore((state) => state.deckCollection.filters);
  const sort = useStore((state) => state.settings.deckCollectionSort);

  useEffect(() => {
    virtuosoRef.current?.scrollToIndex(0);
  }, [filters, sort]);

  const [measureRef, rect] = useMeasure<HTMLDivElement>();
  const [remRef, remRect] = useMeasure<HTMLSpanElement>();

  const rem = remRect.width || 16;
  const gap = GAP_REM * rem;
  const columnWidth = DECK_MIN_WIDTH_REM * rem + gap;

  const getColumns = (depth: number) => {
    const width = rect.width - 2 * depth * railStepRem * rem;
    return Math.max(1, Math.floor((width + gap) / columnWidth));
  };

  const rows = toDeckGridRows(entries, getColumns);

  return (
    <div
      className={cx(selecting && css["selecting"])}
      ref={measureRef}
      style={
        {
          "--rail-step": `${railStepRem}rem`,
          "--deck-grid-gap": `${GAP_REM}rem`,
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true" className={css["rem-probe"]} ref={remRef} />
      <Virtuoso
        ref={virtuosoRef}
        computeItemKey={(_, row) => row.key}
        data={rows}
        defaultItemHeight={97}
        increaseViewportBy={400}
        customScrollParent={scrollParent}
        skipAnimationFrameInResizeObserver
        useWindowScroll={!scrollParent}
        itemContent={(_, row) => {
          if (row.type === "folder-end") {
            return (
              <FolderEndRow ancestors={row.ancestors} folder={row.folder} />
            );
          }

          if (row.type === "folder") {
            return (
              <CollectionRow
                ancestors={row.ancestors}
                drop={{
                  expanded: row.expanded,
                  folderId: row.folder.id,
                  id: row.key,
                }}
              >
                <CollectionEntry
                  deleteDeck={deleteDeck}
                  moveDeck={setMoveDeckId}
                  entry={row}
                  selecting={selecting}
                />
              </CollectionRow>
            );
          }

          return (
            <CollectionRow
              ancestors={row.ancestors}
              drop={{
                folderId: row.ancestors.at(-1)?.id ?? null,
                id: row.key,
              }}
            >
              <div
                className={css["deck-row"]}
                style={
                  {
                    "--columns": getColumns(row.ancestors.length),
                  } as React.CSSProperties
                }
              >
                {row.decks.map((entry) => (
                  <CollectionEntry
                    deleteDeck={deleteDeck}
                    moveDeck={setMoveDeckId}
                    entry={entry}
                    key={entry.key}
                    selecting={selecting}
                  />
                ))}
              </div>
            </CollectionRow>
          );
        }}
      />
      <MoveDecksDialog
        deckIds={moveDeckId ? [moveDeckId] : []}
        onOpenChange={(open) => {
          if (!open) setMoveDeckId(undefined);
        }}
        open={moveDeckId != null}
      />
    </div>
  );
}

type DeckEntry = Extract<DecklistEntry, { type: "deck" }>;

type DeckGridRow =
  | Exclude<DecklistEntry, { type: "deck" }>
  | { ancestors: Folder[]; decks: DeckEntry[]; key: string; type: "decks" };

function toDeckGridRows(
  entries: DecklistEntry[],
  getColumns: (depth: number) => number,
): DeckGridRow[] {
  const rows: DeckGridRow[] = [];
  let current: Extract<DeckGridRow, { type: "decks" }> | undefined;

  for (const entry of entries) {
    if (entry.type !== "deck") {
      rows.push(entry);
      current = undefined;
      continue;
    }

    const columns = getColumns(entry.ancestors.length);

    if (
      current &&
      current.decks.length < columns &&
      current.ancestors.at(-1)?.id === entry.ancestors.at(-1)?.id
    ) {
      current.decks.push(entry);
      continue;
    }

    current = {
      ancestors: entry.ancestors,
      decks: [entry],
      key: `decks:${entry.key}`,
      type: "decks",
    };
    rows.push(current);
  }

  return rows;
}
