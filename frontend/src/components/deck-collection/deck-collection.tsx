import { ExternalLinkIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Scroller } from "@/components/ui/scroller";
import { useStore } from "@/store";
import { selectDecksDisplayList } from "@/store/selectors/deck-collection";
import { selectIsSyncingDecks } from "@/store/selectors/sync";
import css from "./deck-collection.module.css";
import { DeckCollectionActionsMenu } from "./deck-collection-actions-menu";
import { DeckCollectionEmpty } from "./deck-collection-empty";
import { DeckCollectionFilters } from "./deck-collection-filters";
import { DeckCollectionGrid } from "./deck-collection-grid";
import { DeckCollectionSkeleton } from "./deck-collection-skeleton";
import { DeckCollectionSyncStatus } from "./deck-collection-sync-status";
import {
  DeckCollectionSelectionBar,
  DeckSelectionActions,
} from "./deck-collection-selection";
import { useCreateDeckHotkey } from "./hooks";

export function DeckCollection() {
  const { t } = useTranslation();

  const [scrollParent, setScrollParent] = useState<HTMLElement | undefined>();

  const deckCollection = useStore(selectDecksDisplayList);
  const syncing = useStore(selectIsSyncingDecks);

  useCreateDeckHotkey();

  const firstSync = syncing && !deckCollection.total;

  if (!deckCollection.total && !firstSync) {
    return (
      <div className={css["container"]}>
        <DeckCollectionEmpty className={css["empty"]} />
      </div>
    );
  }

  return (
    <div className={css["container"]}>
      <header className={css["header"]}>
        <div className={css["title-row"]}>
          <h2 className={css["title"]}>
            <Link
              className={css["title-link"]}
              data-testid="collection-open-page"
              href="/decks"
            >
              {t("deck_collection.title")}
              <ExternalLinkIcon />
            </Link>
          </h2>
          <DeckCollectionSyncStatus />
        </div>
        <div className={css["actions"]}>
          <DeckCollectionActionsMenu />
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

      {(firstSync ||
        deckCollection.total > 1 ||
        deckCollection.deckCount < deckCollection.total) && (
        <div className={css["filters"]}>
          <DeckCollectionFilters
            disabled={firstSync}
            filteredCount={deckCollection.deckCount}
            totalCount={deckCollection.total}
          />
        </div>
      )}
      <DeckCollectionSelectionBar />
      <Scroller
        className={css["scroller"]}
        padded
        ref={
          setScrollParent as unknown as React.RefObject<HTMLDivElement | null>
        }
        type="hover"
      >
        {firstSync ? (
          <DeckCollectionSkeleton className={css["skeleton"]} />
        ) : (
          <DeckCollectionGrid railStepRem={0.5} scrollParent={scrollParent} />
        )}
      </Scroller>
      <DeckSelectionActions />
    </div>
  );
}
