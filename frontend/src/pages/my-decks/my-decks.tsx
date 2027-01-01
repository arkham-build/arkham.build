import { FolderPlusIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { CardModalProvider } from "@/components/card-modal/card-modal-provider";
import { DeckCollectionActionsMenu } from "@/components/deck-collection/deck-collection-actions-menu";
import { DeckCollectionDnd } from "@/components/deck-collection/deck-collection-dnd";
import { DeckCollectionEmpty } from "@/components/deck-collection/deck-collection-empty";
import {
  DeckCollectionFilters,
  DeckFilterFields,
} from "@/components/deck-collection/deck-collection-filters";
import { DeckCollectionGrid } from "@/components/deck-collection/deck-collection-grid";
import { DeckCollectionSkeleton } from "@/components/deck-collection/deck-collection-skeleton";
import { DeckCollectionSyncStatus } from "@/components/deck-collection/deck-collection-sync-status";
import {
  DeckCollectionSelectionBar,
  DeckSelectionActions,
} from "@/components/deck-collection/deck-collection-selection";
import { useCreateDeckHotkey } from "@/components/deck-collection/hooks";
import { FolderDialog } from "@/components/folders/folder-dialog";
import { Footer } from "@/components/footer";
import { Masthead } from "@/components/masthead";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";
import { Scroller } from "@/components/ui/scroller";
import { useStore } from "@/store";
import { selectDecksDisplayList } from "@/store/selectors/deck-collection";
import { selectIsSyncingDecks } from "@/store/selectors/sync";
import { MQ_FLOATING_SIDEBAR } from "@/utils/constants";
import { cx } from "@/utils/cx";
import { useMedia } from "@/utils/use-media";
import css from "./my-decks.module.css";

function MyDecks() {
  const { t } = useTranslation();

  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [scrollParent, setScrollParent] = useState<HTMLElement | undefined>();

  const deckCollection = useStore(selectDecksDisplayList);
  const syncing = useStore(selectIsSyncingDecks);

  const floatingFilters = useMedia(MQ_FLOATING_SIDEBAR);

  useCreateDeckHotkey();

  const firstSync = syncing && !deckCollection.total;

  const showFilters =
    firstSync ||
    deckCollection.total > 1 ||
    deckCollection.deckCount < deckCollection.total;

  const showSidebar = showFilters && !floatingFilters;

  return (
    <CardModalProvider>
      <div className={cx(css["layout"], showSidebar && css["with-sidebar"])}>
        <PageTitle>{t("deck_collection.title")}</PageTitle>
        <Masthead className={css["masthead"]} />
        <main className={css["main"]}>
          {deckCollection.total || firstSync ? (
            <>
              <header className={css["header"]}>
                <div className={css["title-row"]}>
                  <h1 className={css["title"]}>{t("deck_collection.title")}</h1>
                  <DeckCollectionSyncStatus />
                </div>
                <div className={css["actions"]}>
                  <Button
                    data-testid="my-decks-new-folder"
                    onClick={() => setFolderDialogOpen(true)}
                    size="sm"
                  >
                    <FolderPlusIcon />
                    {t("deck_collection.folder.create")}
                  </Button>
                  <Link asChild to="/deck/create">
                    <Button
                      as="a"
                      data-testid="my-decks-create-deck"
                      size="sm"
                      variant="primary"
                    >
                      <PlusIcon />
                      {t("deck.actions.create")}
                    </Button>
                  </Link>
                  <DeckCollectionActionsMenu />
                </div>
              </header>
              {showFilters && (
                <DeckCollectionFilters
                  bindSlashKey
                  className={css["filters"]}
                  disabled={firstSync}
                  filteredCount={deckCollection.deckCount}
                  filtersPopover={floatingFilters}
                  totalCount={deckCollection.total}
                />
              )}
              <DeckCollectionSelectionBar />
              <DeckCollectionDnd className={css["scroller"]}>
                <Scroller
                  padded
                  ref={setScrollParent as unknown as React.Ref<HTMLDivElement>}
                  type="hover"
                >
                  {firstSync ? (
                    <DeckCollectionSkeleton />
                  ) : (
                    <DeckCollectionGrid scrollParent={scrollParent} />
                  )}
                </Scroller>
              </DeckCollectionDnd>
            </>
          ) : (
            <>
              <h1 className="sr-only">{t("deck_collection.title")}</h1>
              <div className={css["empty"]}>
                <DeckCollectionEmpty
                  className={css["empty-content"]}
                  hideTitle
                />
              </div>
            </>
          )}
          <Footer className={css["footer"]} />
        </main>
        {showSidebar && (
          <aside
            aria-label={t("filters.title")}
            className={cx(css["sidebar"], firstSync && css["disabled"])}
            data-testid="my-decks-filters"
            inert={firstSync}
          >
            <Scroller type="hover" viewportClassName={css["sidebar-content"]}>
              <DeckFilterFields />
            </Scroller>
          </aside>
        )}
        <DeckSelectionActions />
        <FolderDialog
          onOpenChange={setFolderDialogOpen}
          open={folderDialogOpen}
        />
      </div>
    </CardModalProvider>
  );
}

export default MyDecks;
