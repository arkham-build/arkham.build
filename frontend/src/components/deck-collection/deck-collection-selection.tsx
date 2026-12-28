import { FloatingPortal } from "@floating-ui/react";
import { FolderInputIcon, Trash2Icon, XIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MoveDecksDialog } from "@/components/folders/move-decks-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/toast.hooks";
import { useDeleteDecksMutation } from "@/queries/mutations/decks";
import { useStore } from "@/store";
import { FLOATING_PORTAL_ID } from "@/utils/constants";
import {
  selectDeckOrder,
  selectDeckRangeSelectionState,
  selectDeckSelection,
  selectSelectedDeckIds,
} from "@/store/selectors/deck-collection";
import { useHotkey } from "@/utils/use-hotkey";
import css from "./deck-collection-selection.module.css";

export function DeckCollectionSelectionBar() {
  const { t } = useTranslation();

  const selectionState = useStore(selectDeckRangeSelectionState);
  const hasVisibleDecks = useStore(
    (state) => selectDeckOrder(state).length > 0,
  );
  const setAllDecksSelected = useStore((state) => state.setAllDecksSelected);
  const selecting = useStore(
    (state) => selectSelectedDeckIds(state).length > 0,
  );

  if (!selecting) return null;

  return (
    <div className={css["bar"]} data-testid="collection-selection-bar">
      <Checkbox
        checked={selectionState === "checked"}
        data-testid="collection-select-all"
        disabled={!hasVisibleDecks}
        indeterminate={selectionState === "indeterminate"}
        label={t("deck_collection.selection.select_all")}
        onCheckedChange={setAllDecksSelected}
      />
    </div>
  );
}

export function DeckSelectionActions() {
  const { t } = useTranslation();
  const toast = useToast();

  const [moveOpen, setMoveOpen] = useState(false);

  const selectedDeckIds = useStore(selectSelectedDeckIds);
  const hiddenCount = useStore(
    (state) => selectDeckSelection(state).hidden.length,
  );
  const clearDeckSelection = useStore((state) => state.clearDeckSelection);
  const deleteDecksMutation = useDeleteDecksMutation();
  const deleting = deleteDecksMutation.isPending;

  useHotkey("escape", clearDeckSelection, {
    disabled: deleting || !selectedDeckIds.length,
  });

  const onDelete = async () => {
    const count = selectedDeckIds.length;

    const message = [
      t("deck_collection.selection.delete_confirm", { count }),
      hiddenCount &&
        t("deck_collection.selection.delete_confirm_hidden", {
          count: hiddenCount,
        }),
    ]
      .filter(Boolean)
      .join(" ");

    if (!confirm(message)) return;

    const toastId = toast.show({
      children: t("deck_collection.selection.delete_loading", { count }),
      variant: "loading",
    });

    try {
      await deleteDecksMutation.mutateAsync(selectedDeckIds);
    } catch (err) {
      toast.show({
        children: t("deck_collection.selection.delete_error", {
          error: (err as Error).message,
        }),
        variant: "error",
      });
    }

    toast.dismiss(toastId);
  };

  if (!selectedDeckIds.length) return null;

  return (
    <FloatingPortal id={FLOATING_PORTAL_ID}>
      <div
        className={css["actions"]}
        data-testid="collection-selection-actions"
      >
        <div className={css["actions-count"]}>
          {hiddenCount
            ? t("deck_collection.selection.count_hidden", {
                count: selectedDeckIds.length,
                hidden: hiddenCount,
              })
            : t("deck_collection.selection.count", {
                count: selectedDeckIds.length,
              })}
          <Button
            aria-label={t("deck_collection.selection.clear")}
            className={css["actions-clear"]}
            data-testid="collection-selection-actions-clear"
            disabled={deleting}
            iconOnly
            onClick={clearDeckSelection}
            size="sm"
            tooltip={t("deck_collection.selection.clear")}
            variant="bare"
          >
            <XIcon />
          </Button>
        </div>
        <Button
          data-testid="collection-selection-delete"
          disabled={deleting}
          onClick={onDelete}
          size="sm"
          variant="bare"
        >
          <Trash2Icon />
          {t("common.delete")}
        </Button>
        <Button
          data-testid="collection-selection-move"
          disabled={deleting}
          onClick={() => setMoveOpen(true)}
          size="sm"
          variant="bare"
        >
          <FolderInputIcon />
          {t("deck_collection.move.action")}
        </Button>
      </div>
      <MoveDecksDialog
        deckIds={selectedDeckIds}
        onMoved={clearDeckSelection}
        onOpenChange={setMoveOpen}
        open={moveOpen}
      />
    </FloatingPortal>
  );
}

type EntrySelectCheckboxProps = {
  className?: string;
  deckRange: [number, number];
  entryKey: string;
  label: string;
};

export function EntrySelectCheckbox(props: EntrySelectCheckboxProps) {
  const { className, deckRange, entryKey, label } = props;

  const selectionState = useStore((state) =>
    selectDeckRangeSelectionState(state, deckRange),
  );
  const setEntrySelected = useStore((state) => state.setEntrySelected);

  // Some browsers do not forward shift+clicks on a label to its input.
  const onClick = (evt: React.MouseEvent<HTMLDivElement>) => {
    evt.stopPropagation();
    if (!(evt.target instanceof HTMLInputElement)) evt.preventDefault();
    setEntrySelected(entryKey, selectionState !== "checked", evt.shiftKey);
  };

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the input inside handles keyboard input.
    <div className={className} onClick={onClick}>
      <Checkbox
        aria-label={label}
        checked={selectionState === "checked"}
        className={css["entry-checkbox"]}
        data-testid={`collection-select-${entryKey}`}
        hideLabel
        indeterminate={selectionState === "indeterminate"}
        label={null}
      />
    </div>
  );
}
