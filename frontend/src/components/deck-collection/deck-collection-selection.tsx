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
  selectDeckRangeSelectionState,
  selectSelectedDeckIds,
} from "@/store/selectors/deck-collection";
import { useHotkey } from "@/utils/use-hotkey";
import css from "./deck-collection-selection.module.css";

export function DeckCollectionSelectionBar() {
  const { t } = useTranslation();

  const selectionState = useStore((state) =>
    selectDeckRangeSelectionState(state),
  );
  const selectedCount = useStore(selectSelectedDeckIds).length;
  const setAllDecksSelected = useStore((state) => state.setAllDecksSelected);

  return (
    <div className={css["bar"]} data-testid="collection-selection-bar">
      <Checkbox
        checked={selectionState === "checked"}
        data-testid="collection-select-all"
        indeterminate={selectionState === "indeterminate"}
        label={t("deck_collection.selection.select_all")}
        onCheckedChange={setAllDecksSelected}
      />
      <div className={css["summary"]}>
        <span className={css["count"]}>
          {t("deck_collection.selection.count", { count: selectedCount })}
        </span>
        <Button
          aria-label={t("deck_collection.selection.clear")}
          data-testid="collection-selection-clear"
          iconOnly
          onClick={() => setAllDecksSelected(false)}
          size="sm"
          tooltip={t("deck_collection.selection.clear")}
          variant="bare"
        >
          <XIcon />
        </Button>
      </div>
    </div>
  );
}

export function DeckSelectionActions() {
  const { t } = useTranslation();
  const toast = useToast();

  const [moveOpen, setMoveOpen] = useState(false);

  const selectedDeckIds = useStore(selectSelectedDeckIds);
  const setAllDecksSelected = useStore((state) => state.setAllDecksSelected);
  const deleteDecksMutation = useDeleteDecksMutation();

  useHotkey("escape", () => setAllDecksSelected(false), {
    disabled: moveOpen || !selectedDeckIds.length,
  });

  if (!selectedDeckIds.length) return null;

  const onDelete = async () => {
    const count = selectedDeckIds.length;
    if (!confirm(t("deck_collection.selection.delete_confirm", { count }))) {
      return;
    }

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
    } finally {
      toast.dismiss(toastId);
    }
  };

  return (
    <FloatingPortal id={FLOATING_PORTAL_ID}>
      <div
        className={css["actions"]}
        data-testid="collection-selection-actions"
      >
        <div className={css["actions-count"]}>
          {t("deck_collection.selection.count", {
            count: selectedDeckIds.length,
          })}
          <Button
            aria-label={t("deck_collection.selection.clear")}
            data-testid="collection-selection-actions-clear"
            iconOnly
            onClick={() => setAllDecksSelected(false)}
            size="sm"
            tooltip={t("deck_collection.selection.clear")}
            variant="bare"
          >
            <XIcon />
          </Button>
        </div>
        <Button
          data-testid="collection-selection-delete"
          disabled={deleteDecksMutation.isPending}
          onClick={onDelete}
          size="sm"
          variant="bare"
        >
          <Trash2Icon />
          {t("deck_collection.selection.delete")}
        </Button>
        <Button
          data-testid="collection-selection-move"
          onClick={() => setMoveOpen(true)}
          size="sm"
          variant="bare"
        >
          <FolderInputIcon />
          {t("deck_collection.selection.move")}
        </Button>
      </div>
      <MoveDecksDialog
        deckIds={selectedDeckIds}
        onMoved={() => setAllDecksSelected(false)}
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
    setEntrySelected(
      { deckRange, key: entryKey },
      selectionState !== "checked",
      evt.shiftKey,
    );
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
