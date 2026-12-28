import { FolderPlusIcon, PlusIcon, UploadIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { DeckCollectionEmpty } from "@/components/deck-collection/deck-collection-empty";
import {
  DeckCollectionFilters,
  DeckFilterFields,
} from "@/components/deck-collection/deck-collection-filters";
import { useCreateDeckHotkey } from "@/components/deck-collection/hooks";
import { DeckCollectionGrid } from "@/components/deck-collection/deck-collection-grid";
import { DeckJsonImportInput } from "@/components/deck-collection/deck-collection-import";
import {
  DeckCollectionSelectionBar,
  DeckSelectionActions,
} from "@/components/deck-collection/deck-collection-selection";
import { FolderDialog } from "@/components/folders/folder-dialog";
import { Masthead } from "@/components/masthead";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";
import { Scroller } from "@/components/ui/scroller";
import { useStore } from "@/store";
import { selectDecksDisplayList } from "@/store/selectors/deck-collection";
import { MQ_FLOATING_SIDEBAR } from "@/utils/constants";
import { cx } from "@/utils/cx";
import { useMedia } from "@/utils/use-media";
import css from "./my-decks.module.css";

function MyDecks() {
  const { t } = useTranslation();

  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [scrollParent, setScrollParent] = useState<HTMLElement | undefined>();

  const deckCollection = useStore(selectDecksDisplayList);

  const floatingFilters = useMedia(MQ_FLOATING_SIDEBAR);

  useCreateDeckHotkey();

  const showFilters =
    deckCollection.total > 1 || deckCollection.deckCount < deckCollection.total;

  const showSidebar = showFilters && !floatingFilters;

  return (
    <div className={cx(css["layout"], showSidebar && css["with-sidebar"])}>
      <PageTitle>{t("deck_collection.title")}</PageTitle>
      <Masthead className={css["masthead"]} />
      <DeckJsonImportInput id="my-decks-import" />
      <main className={css["main"]}>
        {deckCollection.total ? (
          <header className={css["header"]}>
            <h1 className={css["title"]}>{t("deck_collection.title")}</h1>
            <div className={css["actions"]}>
              <Button
                data-testid="my-decks-new-folder"
                onClick={() => setFolderDialogOpen(true)}
                size="sm"
              >
                <FolderPlusIcon />
                {t("deck_collection.folder.create")}
              </Button>
              <Button
                as="label"
                data-testid="my-decks-import"
                htmlFor="my-decks-import"
                size="sm"
              >
                <UploadIcon />
                {t("deck_collection.import_json")}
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
            </div>
          </header>
        ) : (
          <h1 className="sr-only">{t("deck_collection.title")}</h1>
        )}
        {showFilters && (
          <DeckCollectionFilters
            bindSlashKey
            className={css["filters"]}
            filteredCount={deckCollection.deckCount}
            filtersPopover={floatingFilters}
            totalCount={deckCollection.total}
          />
        )}
        <DeckCollectionSelectionBar />
        {deckCollection.total ? (
          <Scroller
            className={css["scroller"]}
            padded
            ref={setScrollParent as unknown as React.Ref<HTMLDivElement>}
            type="hover"
          >
            <DeckCollectionGrid scrollParent={scrollParent} />
          </Scroller>
        ) : (
          <div className={css["empty"]}>
            <DeckCollectionEmpty className={css["empty-content"]} hideTitle />
          </div>
        )}
      </main>
      {showSidebar && (
        <aside
          aria-label={t("filters.title")}
          className={css["sidebar"]}
          data-testid="my-decks-filters"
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
  );
}

export default MyDecks;
