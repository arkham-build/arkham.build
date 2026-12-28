import { type DeckId, isArkhamDBIdentity } from "@arkham-build/shared";
import { EllipsisIcon, PlusIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Virtuoso } from "react-virtuoso";
import { Link, useLocation } from "wouter";
import { useDeleteDeck } from "@/components/deck-display/hooks";
import {
  DeckSummary,
  DeckSummaryQuickActions,
} from "@/components/deck-summary/deck-summary";
import { Button } from "@/components/ui/button";
import {
  DropdownButton,
  DropdownItem,
  DropdownMenu,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Scroller } from "@/components/ui/scroller";
import { useToast } from "@/components/ui/toast.hooks";
import {
  useDeleteAllDecksMutation,
  useImportFromFilesMutation,
} from "@/queries/mutations/decks";
import { useStore } from "@/store";
import type { Folder } from "@/store/slices/data.types";
import {
  type DecklistEntry,
  selectDecksDisplayList,
  selectSelectedDeckIds,
} from "@/store/selectors/deck-collection";
import { ARCHIVE_FOLDER_ID, ARKHAMDB_WARNING_VISIBLE } from "@/utils/constants";
import {
  createAuthRedirectPath,
  getCurrentLocalPath,
} from "@/utils/navigation-returns";
import { cx } from "@/utils/cx";
import { useHotkey } from "@/utils/use-hotkey";
import { useLongPress } from "@/utils/use-long-press";
import { getFolderTint } from "../folders/folder-colors";
import { Notice } from "../ui/notice";
import css from "./deck-collection.module.css";
import { DeckCollectionFilters } from "./deck-collection-filters";
import { DeckCollectionFolder } from "./deck-collection-folder";
import { DeckCollectionImport } from "./deck-collection-import";
import {
  DeckCollectionSelectionBar,
  DeckSelectionActions,
  EntrySelectCheckbox,
} from "./deck-collection-selection";

export function DeckCollection() {
  const { t } = useTranslation();
  const [popoverOpen, setPopoverOpen] = useState(false);

  const [scrollParent, setScrollParent] = useState<HTMLElement | undefined>();

  const [, navigate] = useLocation();
  const toast = useToast();

  const deckCollection = useStore(selectDecksDisplayList);

  const selecting = useStore(
    (state) => selectSelectedDeckIds(state).length > 0,
  );

  const importDecksMutation = useImportFromFilesMutation();
  const deleteAllDecksMutation = useDeleteAllDecksMutation();

  const hasConnections = useStore(
    (state) => state.auth.status === "authenticated",
  );

  const hasArkhamDBConnection = useStore(
    (state) =>
      state.auth.status === "authenticated" &&
      !!state.auth.session?.identities.some(isArkhamDBIdentity),
  );

  const onAddFiles = async (evt: React.ChangeEvent<HTMLInputElement>) => {
    const input = evt.currentTarget;
    const files = Array.from(input.files ?? []);
    if (!files.length) return;

    const toastId = toast.show({
      children: t("deck_collection.import_loading"),
      variant: "loading",
    });

    try {
      await importDecksMutation.mutateAsync(files);
    } catch (error) {
      toast.show({
        children: t("deck_collection.import_error", {
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        variant: "error",
      });
    }

    input.value = "";
    setPopoverOpen(false);
    toast.dismiss(toastId);
  };

  const onDeleteAll = async () => {
    const confirmed = confirm(t("deck_collection.delete_all_confirm"));

    if (confirmed) {
      setPopoverOpen(false);

      const toastId = toast.show({
        children: t("deck_collection.delete_all_loading"),
        variant: "loading",
      });
      try {
        await deleteAllDecksMutation.mutateAsync();
        toast.dismiss(toastId);
      } catch (err) {
        toast.dismiss(toastId);
        toast.show({
          children: t("deck_collection.delete_all_error", {
            error: (err as Error)?.message,
          }),
          variant: "error",
        });
      }
    }
  };

  const deleteDeck = useDeleteDeck();

  const onNewDeck = () => {
    navigate("/deck/create");
  };

  useHotkey("n", onNewDeck);

  return (
    <div className={cx(css["container"], selecting && css["selecting"])}>
      <input
        className="sr-only"
        accept="application/json"
        id="collection-import"
        type="file"
        multiple
        onChange={onAddFiles}
      />
      {ARKHAMDB_WARNING_VISIBLE && hasArkhamDBConnection && (
        <Notice className={css["banner"]} variant="warning">
          {t("deck_collection.arkhamdb_response_time_banner")}
        </Notice>
      )}
      <header className={css["header"]}>
        <h2 className={css["title"]}>{t("deck_collection.title")}</h2>
        <div className={css["actions"]}>
          {!hasConnections && <DeckCollectionImport />}
          <Popover onOpenChange={setPopoverOpen} open={popoverOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="bare"
                data-testid="collection-more-actions"
                aria-label={t("common.more_actions")}
              >
                <EllipsisIcon />
              </Button>
            </PopoverTrigger>
            <PopoverContent>
              <DropdownMenu>
                <DropdownItem>
                  <Button
                    as="label"
                    data-testid="collection-import-button"
                    htmlFor="collection-import"
                    full
                    variant="bare"
                  >
                    <UploadIcon /> {t("deck_collection.import_json")}
                  </Button>
                </DropdownItem>
                <DropdownButton
                  data-testid="collection-delete-all"
                  onClick={onDeleteAll}
                  full
                  variant="bare"
                >
                  <Trash2Icon /> {t("deck_collection.delete_all")}
                </DropdownButton>
              </DropdownMenu>
            </PopoverContent>
          </Popover>
        </div>
      </header>
      <div className={css["cta"]}>
        <Link asChild to="/deck/create">
          <Button
            as="a"
            data-testid="collection-create-deck"
            size="sm"
            variant="primary"
          >
            <PlusIcon />
            {t("deck.actions.create")}
          </Button>
        </Link>
      </div>

      {(deckCollection.total > 1 ||
        deckCollection.deckCount < deckCollection.total) && (
        <div className={css["filters"]}>
          <DeckCollectionFilters
            filteredCount={deckCollection.deckCount}
            totalCount={deckCollection.total}
          />
        </div>
      )}
      {selecting && <DeckCollectionSelectionBar />}
      {deckCollection.total ? (
        <Scroller
          className={css["scroller"]}
          padded
          ref={
            setScrollParent as unknown as React.RefObject<HTMLDivElement | null>
          }
          type="hover"
        >
          <Virtuoso
            computeItemKey={(_, entry) => entry.key}
            customScrollParent={scrollParent}
            data={deckCollection.entries}
            defaultItemHeight={97}
            overscan={5}
            totalCount={deckCollection.total}
            skipAnimationFrameInResizeObserver
            itemContent={(_, entry) =>
              entry.type === "folder-end" ? (
                <CollectionRow
                  ancestors={entry.ancestors}
                  className={css["folder-end"]}
                >
                  <div
                    aria-hidden="true"
                    className={css["folder-end-cap"]}
                    style={
                      {
                        "--folder-tint": getFolderTint(entry.folder),
                      } as React.CSSProperties
                    }
                  />
                </CollectionRow>
              ) : (
                <DeckCollectionEntry
                  deleteDeck={deleteDeck}
                  entry={entry}
                  selecting={selecting}
                />
              )
            }
          />
        </Scroller>
      ) : (
        <div className={css["placeholder-container"]}>
          <figure className={css["placeholder"]}>
            <i className="icon-deck" />
            <figcaption className={css["placeholder-caption"]}>
              {t("deck_collection.collection_empty")}
              <nav className={css["placeholder-actions"]}>
                <Link href="/deck/create" asChild>
                  <Button variant="bare">
                    <PlusIcon />
                    {t("deck.actions.create")}
                  </Button>
                </Link>
                <Link
                  asChild
                  href={createAuthRedirectPath(
                    "/auth/login",
                    getCurrentLocalPath(),
                  )}
                >
                  <Button variant="bare">{t("auth.login.action")}</Button>
                </Link>
              </nav>
            </figcaption>
          </figure>
        </div>
      )}
      {selecting && <DeckSelectionActions />}
    </div>
  );
}

type SelectableEntry = Exclude<DecklistEntry, { type: "folder-end" }>;

type EntryProps = {
  deleteDeck: (id: DeckId) => Promise<void>;
  selecting: boolean;
};

type CollectionRowProps = {
  ancestors: Folder[];
} & React.ComponentProps<"div">;

function CollectionRow(props: CollectionRowProps) {
  const { ancestors, children, className, ...rest } = props;

  return (
    <div
      {...rest}
      className={cx(css["collection-entry"], className)}
      style={{ "--depth": ancestors.length } as React.CSSProperties}
    >
      {ancestors.map((folder, index) => (
        <span
          aria-hidden="true"
          className={css["rail"]}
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

function DeckCollectionEntry(props: EntryProps & { entry: SelectableEntry }) {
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
    <CollectionRow {...longPress} ancestors={entry.ancestors}>
      {entry.type === "folder" ? (
        <DeckCollectionFolder
          count={entry.count}
          editable={entry.folder.id !== ARCHIVE_FOLDER_ID}
          expanded={entry.expanded}
          folder={entry.folder}
          selectControl={selecting && selectControl}
        />
      ) : (
        <DeckCollectionDeckEntry
          {...props}
          entry={entry}
          selectControl={selectControl}
        />
      )}
    </CollectionRow>
  );
}

function DeckCollectionDeckEntry(
  props: EntryProps & {
    entry: Extract<DecklistEntry, { type: "deck" }>;
    selectControl: React.ReactNode;
  },
) {
  const { deleteDeck, entry, selectControl, selecting } = props;
  const { deck } = entry;

  const hasSyncConflict = useStore(
    (state) => state.sync.decks.items[deck.id]?.status === "conflict",
  );
  const selected = useStore(
    (state) => !!state.deckCollection.selection.deckIds[deck.id],
  );
  const setEntrySelected = useStore((state) => state.setEntrySelected);

  const onClick = (evt: React.MouseEvent) => {
    if (!selecting) return;
    evt.preventDefault();
    setEntrySelected(entry.key, !selected, evt.shiftKey);
  };

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the select checkbox handles keyboard input.
    <div
      className={css["deck"]}
      data-testid={`collection-deck-${deck.name}`}
      onClick={onClick}
    >
      <DeckSummary
        className={cx(selected && css["selected"])}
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
          selectControl={selectControl}
          selecting={selecting}
        />
      </DeckSummary>
    </div>
  );
}
