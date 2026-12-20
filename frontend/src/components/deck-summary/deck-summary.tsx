import type { Id } from "@arkham-build/shared";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CircleAlertIcon,
  CircleQuestionMarkIcon,
  CopyIcon,
  FolderInputIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import type { DeckValidationResult } from "@/store/lib/deck-validation";
import { deckTags } from "@/store/lib/resolve-deck";
import type { DeckSummary as DeckSummaryType } from "@/store/lib/types";
import { displayAttribute, getCardColor } from "@/utils/card-utils";
import { cx } from "@/utils/cx";
import { CardThumbnail } from "../card-thumbnail";
import { useChangeArchiveStatus } from "../deck-display/hooks";
import { DeckStats } from "../deck-stats";
import {
  DeckTags,
  DeckTagsContainer,
  LimitedCardPoolTag,
  ProviderTag,
  SealedDeckTag,
} from "../deck-tags/deck-tags";
import { FolderTag } from "../folders/folder-tag";
import { MoveDecksDialog } from "../folders/move-decks-dialog";
import { Button } from "../ui/button";
import { CopyToClipboard } from "../ui/copy-to-clipboard";
import { DefaultTooltip } from "../ui/tooltip";
import css from "./deck-summary.module.css";

type DeckSummaryProps = {
  children?: React.ReactNode;
  deck: DeckSummaryType;
  elevation?: "normal" | "elevated";
  hasSyncConflict?: boolean;
  inertLink?: boolean;
  interactive?: boolean;
  showThumbnail?: boolean;
  showShadow?: boolean;
  showProviderTag?: boolean;
  size?: "sm";
  variant?: "base" | "interactive" | "interactive-bright";
  type?: "deck" | "decklist";
  validation?: DeckValidationResult | string | null;
} & React.ComponentProps<"article">;

export function DeckSummary(props: DeckSummaryProps) {
  const {
    children,
    deck,
    elevation,
    hasSyncConflict,
    inertLink,
    interactive,
    showShadow,
    showThumbnail,
    showProviderTag,
    size,
    type = "deck",
    validation,
    ...rest
  } = props;

  const { t } = useTranslation();

  const backgroundCls = getCardColor(deck.investigatorBack.card, "background");
  const borderCls = getCardColor(deck.investigatorBack.card, "border");

  const card = {
    ...deck.investigatorFront.card,
    parallel:
      deck.investigatorFront.card.parallel ||
      deck.investigatorBack.card.parallel,
  };

  return (
    <article
      {...rest}
      className={cx(
        css["summary"],
        borderCls,
        interactive && css["interactive"],
        showShadow && css["shadow"],
        size && css[size],
        elevation === "elevated" && css["elevated"],
        rest.className,
      )}
    >
      <Link href={`/${type}/view/${deck.id}`} inert={inertLink}>
        <header className={cx(css["header"], backgroundCls)}>
          {showThumbnail && (
            <div className={css["thumbnail"]}>
              <CardThumbnail card={card} />
              {hasSyncConflict && (
                <DefaultTooltip
                  tooltip={t("deck_sync.conflict.collection_badge")}
                >
                  <CircleQuestionMarkIcon className={css["conflict"]} />
                </DefaultTooltip>
              )}
              {!hasSyncConflict &&
                !!validation &&
                (typeof validation === "string" || !validation?.valid) && (
                  <div className={css["validation"]}>
                    <CircleAlertIcon />
                  </div>
                )}
            </div>
          )}
          <div className={css["header-container"]}>
            <div className={cx(css["info-container"])}>
              <h3 className={css["title"]} data-testid="deck-summary-title">
                {deck.name}
              </h3>
              <div className={cx(css["header-row"], css["wrap"])}>
                <div className={css["header-row"]}>
                  {card.parallel && (
                    <DefaultTooltip tooltip={t("deck.stats.uses_parallel")}>
                      <i className="icon-parallel" />
                    </DefaultTooltip>
                  )}
                  <h4
                    className={css["sub"]}
                    data-testid="deck-summary-investigator"
                  >
                    {displayAttribute(card, "name")}
                  </h4>
                </div>
                <DeckStats deck={deck} />
              </div>
            </div>
          </div>
        </header>
      </Link>
      <div className={css["meta"]}>
        {children}
        <DeckTagsContainer>
          {(type === "deck" || showProviderTag) && <ProviderTag deck={deck} />}
          {type === "deck" && <FolderTag deckId={deck.id} />}
          <LimitedCardPoolTag deck={deck} omitLegacy />
          <SealedDeckTag deck={deck} />
          <DeckTags tags={deckTags(deck, type === "decklist" ? ", " : " ")} />
        </DeckTagsContainer>
      </div>
    </article>
  );
}

type DeckSummaryQuickActionsProps = {
  deck: DeckSummaryType;
  selectControl?: React.ReactNode;
  selecting?: boolean;
  onDeleteDeck?: (id: Id) => Promise<void>;
  onDuplicateDeck?: (id: Id) => void;
};

export function DeckSummaryQuickActions(props: DeckSummaryQuickActionsProps) {
  const { deck, onDeleteDeck, onDuplicateDeck, selectControl, selecting } =
    props;

  const { t } = useTranslation();

  const onDuplicate = (evt: React.MouseEvent) => {
    cancelEvent(evt);
    onDuplicateDeck?.(deck.id);
  };

  const onDelete = (evt: React.MouseEvent) => {
    cancelEvent(evt);
    void onDeleteDeck?.(deck.id)?.catch(console.error);
  };

  const { isArchived, toggleArchived } = useChangeArchiveStatus(deck.id);

  const onArchive = (evt: React.MouseEvent) => {
    cancelEvent(evt);
    toggleArchived();
  };

  const [moveOpen, setMoveOpen] = useState(false);

  const onMove = (evt: React.MouseEvent) => {
    cancelEvent(evt);
    setMoveOpen(true);
  };

  return (
    <nav className={cx(css["quick-actions"], selecting && css["visible"])}>
      {selectControl}
      {!selecting && (
        <>
          <Link href={`/deck/edit/${deck.id}`} asChild>
            <Button
              as="a"
              aria-label={t("deck.actions.edit")}
              className={css["quick-action"]}
              iconOnly
              tooltip={t("deck.actions.edit")}
            >
              <PencilIcon />
            </Button>
          </Link>
          <Link href={`/deck/view/${deck.id}?upgrade`} asChild>
            <Button
              as="a"
              aria-label={t("deck.actions.upgrade")}
              className={css["quick-action"]}
              iconOnly
              tooltip={t("deck.actions.upgrade")}
            >
              <i className="icon-xp-bold" />
            </Button>
          </Link>
          <Button
            className={css["quick-action"]}
            iconOnly
            onClick={onArchive}
            tooltip={
              isArchived
                ? t("deck.actions.unarchive")
                : t("deck.actions.archive")
            }
          >
            {isArchived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
          </Button>
          <Button
            aria-label={t("deck.actions.move")}
            className={css["quick-action"]}
            iconOnly
            onClick={onMove}
            tooltip={t("deck.actions.move")}
          >
            <FolderInputIcon />
          </Button>
          <MoveDecksDialog
            deckIds={[deck.id]}
            onOpenChange={setMoveOpen}
            open={moveOpen}
          />
          <Button
            className={css["quick-action"]}
            iconOnly
            tooltip={t("deck.actions.duplicate")}
            onClick={onDuplicate}
          >
            <CopyIcon />
          </Button>
          <CopyToClipboard
            className={css["quick-action"]}
            text={deck.id.toString()}
            tooltip={t("deck.actions.copy_id")}
          />
          <Button
            className={css["quick-action"]}
            iconOnly
            onClick={onDelete}
            tooltip={t("deck.actions.delete")}
          >
            <Trash2Icon />
          </Button>
        </>
      )}
    </nav>
  );
}

function cancelEvent(evt: React.MouseEvent) {
  evt.preventDefault();
  evt.stopPropagation();
}
