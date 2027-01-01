import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  MeasuringStrategy,
  MouseSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { FolderXIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DeckSummary } from "@/components/deck-summary/deck-summary";
import { MOTION_EASE_OUT } from "@/components/ui/transition-styles";
import { useToast } from "@/components/ui/toast.hooks";
import { useStore } from "@/store";
import { selectDeckFolderLookup } from "@/store/selectors/decks";
import { useHttpClient } from "@/store/services/http-client.context";
import { cx } from "@/utils/cx";
import css from "./deck-collection-dnd.module.css";
import {
  type DragData,
  type DropData,
  useFolderDroppable,
} from "./deck-collection-dnd.hooks";

type Props = {
  children: React.ReactNode;
  className?: string;
};

export function DeckCollectionDnd(props: Props) {
  const { children, className } = props;

  const { t } = useTranslation();
  const toast = useToast();
  const client = useHttpClient();

  const [dragged, setDragged] = useState<DragData>();

  const setDecksFolder = useStore((state) => state.setDecksFolder);
  const clearDeckSelection = useStore((state) => state.clearDeckSelection);
  const getDeckFolderId = useStore(selectDeckFolderLookup);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
  );

  const onDragStart = (evt: DragStartEvent) => {
    setDragged(evt.active.data.current as DragData);
    preventClickAfterMouseUp();
  };

  const onDragEnd = async (evt: DragEndEvent) => {
    setDragged(undefined);

    // The source row may be unmounted by virtualization, so `evt.active` can lose its data.
    if (!evt.over || !dragged) return;

    const { folderId } = evt.over.data.current as DropData;
    const { deckIds } = dragged;

    if (deckIds.every((id) => (getDeckFolderId(id) ?? null) === folderId)) {
      return;
    }

    if (deckIds.length > 1) clearDeckSelection();

    try {
      await setDecksFolder(client, deckIds, folderId);
    } catch (err) {
      toast.show({
        children: t("deck_collection.move.error", {
          error: (err as Error).message,
        }),
        variant: "error",
      });
    }
  };

  return (
    <DndContext
      collisionDetection={pointerWithin}
      // The root drop zone shifts the list when it appears.
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragCancel={() => setDragged(undefined)}
      onDragEnd={onDragEnd}
      onDragStart={onDragStart}
      sensors={sensors}
    >
      <div className={cx(css["container"], className)}>
        {dragged?.deckIds.some((id) => getDeckFolderId(id) != null) && (
          <RootDropZone />
        )}
        {children}
      </div>
      <DragOverlay
        className={css["overlay"]}
        dropAnimation={{ duration: 200, easing: MOTION_EASE_OUT }}
      >
        {dragged && (
          <div className={css["dragged"]}>
            <DeckSummary
              deck={dragged.deck}
              inertLink
              showThumbnail
              size="sm"
            />
            {dragged.deckIds.length > 1 && (
              <span className={css["count"]}>{dragged.deckIds.length}</span>
            )}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function RootDropZone() {
  const { t } = useTranslation();

  const { setNodeRef, target } = useFolderDroppable({
    folderId: null,
    id: "folder-root",
  });

  return (
    <div
      className={cx(css["root-drop-zone"], target && css["target"])}
      data-testid="collection-drop-root"
      ref={setNodeRef}
    >
      <FolderXIcon />
      {t("deck_collection.folder.none")}
    </div>
  );
}

function preventClickAfterMouseUp() {
  window.addEventListener("click", preventClick, { capture: true });
  window.addEventListener(
    "mouseup",
    () =>
      setTimeout(() =>
        window.removeEventListener("click", preventClick, { capture: true }),
      ),
    { capture: true, once: true },
  );
}

function preventClick(evt: MouseEvent) {
  evt.preventDefault();
  evt.stopPropagation();
}
