import { FloatingPortal } from "@floating-ui/react";
import { FolderInputIcon, ListChecksIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MoveDecksDialog } from "@/components/folders/move-decks-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/toast.hooks";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDeleteDecksMutation } from "@/queries/mutations/decks";
import { useStore } from "@/store";
import { FLOATING_PORTAL_ID } from "@/utils/constants";
import {
  selectDeckRangeSelectionState,
  selectSelectedDeckIds,
} from "@/store/selectors/deck-collection";
import css from "./deck-collection-selection.module.css";

export function DeckSelectionToggle() {
  const { t } = useTranslation();

  const selecting = useStore((state) => state.deckCollection.selection.active);
  const setDeckSelectionActive = useStore(
    (state) => state.setDeckSelectionActive,
  );

  return (
    <ToggleGroup
      icons
      onValueChange={(value) => setDeckSelectionActive(value.length > 0)}
      type="multiple"
      value={selecting ? ["select"] : []}
    >
      <ToggleGroupItem
        aria-label={t("deck_collection.selection.toggle")}
        data-testid="collection-toggle-selection"
        size="sm"
        tooltip={t("deck_collection.selection.toggle")}
        value="select"
      >
        <ListChecksIcon />
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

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
      <span className={css["count"]}>
        {t("deck_collection.selection.count", { count: selectedCount })}
      </span>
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

  const disabled = deckRange[0] === deckRange[1];

  // Some browsers do not forward shift+clicks on a label to its input.
  const onClick = (evt: React.MouseEvent<HTMLDivElement>) => {
    if (!(evt.target instanceof HTMLInputElement)) evt.preventDefault();
    if (!disabled) {
      setEntrySelected(
        { deckRange, key: entryKey },
        selectionState !== "checked",
        evt.shiftKey,
      );
    }
  };

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the input inside handles keyboard input.
    <div className={className} onClick={onClick}>
      <Checkbox
        checked={selectionState === "checked"}
        className={css["entry-checkbox"]}
        data-testid={`collection-select-${entryKey}`}
        disabled={disabled}
        hideLabel
        indeterminate={selectionState === "indeterminate"}
        label={label}
      />
    </div>
  );
}
