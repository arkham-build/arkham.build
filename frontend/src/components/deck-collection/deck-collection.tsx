import {
  EllipsisIcon,
  ExternalLinkIcon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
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
import { useDeleteAllDecksMutation } from "@/queries/mutations/decks";
import { useStore } from "@/store";
import { selectDecksDisplayList } from "@/store/selectors/deck-collection";
import css from "./deck-collection.module.css";
import { DeckCollectionEmpty } from "./deck-collection-entries";
import { DeckCollectionFilters } from "./deck-collection-filters";
import { DeckCollectionGrid } from "./deck-collection-grid";
import {
  DeckCollectionImport,
  DeckJsonImportInput,
} from "./deck-collection-import";
import {
  DeckCollectionSelectionBar,
  DeckSelectionActions,
} from "./deck-collection-selection";
import { useCreateDeckHotkey } from "./hooks";

export function DeckCollection() {
  const { t } = useTranslation();
  const [popoverOpen, setPopoverOpen] = useState(false);

  const [scrollParent, setScrollParent] = useState<HTMLElement | undefined>();

  const toast = useToast();

  const deckCollection = useStore(selectDecksDisplayList);

  const deleteAllDecksMutation = useDeleteAllDecksMutation();

  const hasConnections = useStore(
    (state) => state.auth.status === "authenticated",
  );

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

  useCreateDeckHotkey();

  return (
    <div className={css["container"]}>
      <DeckJsonImportInput
        id="collection-import"
        onImported={() => setPopoverOpen(false)}
      />
      <header className={css["header"]}>
        <h2 className={css["title"]}>{t("deck_collection.title")}</h2>
        <div className={css["actions"]}>
          <Link asChild href="/decks">
            <Button
              as="a"
              data-testid="collection-open-page"
              size="sm"
              tooltip={t("my_decks.open")}
              variant="bare"
            >
              <ExternalLinkIcon />
              {t("deck_collection.open_page")}
            </Button>
          </Link>
          {!hasConnections && <DeckCollectionImport />}
          <Popover onOpenChange={setPopoverOpen} open={popoverOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="bare"
                data-testid="collection-more-actions"
                iconOnly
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
      <DeckCollectionSelectionBar />
      {deckCollection.total ? (
        <Scroller
          className={css["scroller"]}
          padded
          ref={
            setScrollParent as unknown as React.RefObject<HTMLDivElement | null>
          }
          type="hover"
        >
          <DeckCollectionGrid railStepRem={0.5} scrollParent={scrollParent} />
        </Scroller>
      ) : (
        <DeckCollectionEmpty />
      )}
      <DeckSelectionActions />
    </div>
  );
}
