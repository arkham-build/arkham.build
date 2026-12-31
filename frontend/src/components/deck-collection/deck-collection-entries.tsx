import type { DeckId } from "@arkham-build/shared";
import {
  DeckSummary,
  DeckSummaryQuickActions,
} from "@/components/deck-summary/deck-summary";
import { useStore } from "@/store";
import type { DecklistEntry } from "@/store/selectors/deck-collection";
import type { Folder } from "@/store/slices/data.types";
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import { cx } from "@/utils/cx";
import { useLongPress } from "@/utils/use-long-press";
import { getFolderTint } from "../folders/folder-colors";
import css from "./deck-collection.module.css";
import {
  type FolderDroppableOptions,
  useDeckDraggable,
  useFolderDroppable,
} from "./deck-collection-dnd.hooks";
import { DeckCollectionFolder } from "./deck-collection-folder";
import { EntrySelectCheckbox } from "./deck-collection-selection";

type SelectableEntry = Exclude<DecklistEntry, { type: "folder-end" }>;

type CollectionRowProps = {
  ancestors: Folder[];
  drop: FolderDroppableOptions;
} & React.ComponentProps<"div">;

export function CollectionRow(props: CollectionRowProps) {
  const { ancestors, children, className, drop, ...rest } = props;

  const droppable = useFolderDroppable(drop);

  return (
    <div
      {...rest}
      className={cx(
        css["collection-entry"],
        droppable.target && css["drop-target"],
        className,
      )}
      ref={droppable.ref}
      style={{ "--depth": ancestors.length } as React.CSSProperties}
    >
      {ancestors.map((folder, index) => (
        <span
          aria-hidden="true"
          className={cx(
            css["rail"],
            droppable.target && folder.id === drop.folderId && css["target"],
          )}
          key={folder.id}
          style={
            {
              "--rail-index": index,
              "--folder-tint": getFolderTint(folder),
            } as React.CSSProperties
          }
        />
      ))}
      {children}
    </div>
  );
}

export function FolderEndRow(props: { ancestors: Folder[]; folder: Folder }) {
  const { ancestors, folder } = props;

  return (
    <CollectionRow
      ancestors={ancestors}
      className={css["folder-end"]}
      drop={{ folderId: folder.id, id: `folder-end:${folder.id}` }}
    >
      <div
        aria-hidden="true"
        className={css["folder-end-cap"]}
        style={
          { "--folder-tint": getFolderTint(folder) } as React.CSSProperties
        }
      />
    </CollectionRow>
  );
}

type CollectionEntryProps = {
  deleteDeck: (id: DeckId) => Promise<void>;
  moveDeck: (id: DeckId) => void;
  entry: SelectableEntry;
  selecting: boolean;
};

export function CollectionEntry(props: CollectionEntryProps) {
  const { entry, selecting } = props;

  const setEntrySelected = useStore((state) => state.setEntrySelected);

  const selectable = entry.deckRange[1] > entry.deckRange[0];

  const longPress = useLongPress(
    () => setEntrySelected(entry.key, true, false),
    { enabled: selectable && !selecting },
  );

  const selectControl = selectable && (
    <EntrySelectCheckbox
      className={entry.type === "deck" ? css["deck-select"] : undefined}
      deckRange={entry.deckRange}
      entryKey={entry.key}
      label={entry.type === "deck" ? entry.deck.name : entry.folder.name}
    />
  );

  return (
    <div {...longPress}>
      {entry.type === "folder" ? (
        <DeckCollectionFolder
          count={entry.count}
          editable={entry.folder.id !== ARCHIVE_FOLDER_ID}
          expanded={entry.expanded}
          folder={entry.folder}
          selectControl={selecting && selectControl}
        />
      ) : (
        <DeckEntry {...props} entry={entry} selectControl={selectControl} />
      )}
    </div>
  );
}

function DeckEntry(
  props: CollectionEntryProps & {
    entry: Extract<DecklistEntry, { type: "deck" }>;
    selectControl: React.ReactNode;
  },
) {
  const { deleteDeck, entry, moveDeck, selectControl, selecting } = props;
  const { deck } = entry;

  const hasSyncConflict = useStore(
    (state) => state.sync.decks.items[deck.id]?.status === "conflict",
  );
  const selected = useStore(
    (state) => !!state.deckCollection.selection.deckIds[deck.id],
  );
  const setEntrySelected = useStore((state) => state.setEntrySelected);

  const draggable = useDeckDraggable(deck);

  const onClick = (evt: React.MouseEvent) => {
    if (!selecting) return;
    evt.preventDefault();
    setEntrySelected(entry.key, !selected, evt.shiftKey);
  };

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the select checkbox handles keyboard input.
    <div
      {...draggable.listeners}
      className={cx(css["deck"], draggable.dragging && css["dragging"])}
      data-testid={`collection-deck-${deck.name}`}
      onClick={onClick}
      ref={draggable.ref}
    >
      <DeckSummary
        className={cx(css["deck-summary"], selected && css["selected"])}
        data-testid="collection-deck"
        deck={deck}
        hasSyncConflict={hasSyncConflict}
        inertLink={selecting}
        interactive
        showThumbnail
        size="sm"
        validation={deck.problem}
      >
        <DeckSummaryQuickActions
          deck={deck}
          onDeleteDeck={deleteDeck}
          onMoveDeck={moveDeck}
          selectControl={selectControl}
          selecting={selecting}
        />
      </DeckSummary>
    </div>
  );
}
