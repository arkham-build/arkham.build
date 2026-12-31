import type { Id } from "@arkham-build/shared";
import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import { useEffect } from "react";
import { useStore } from "@/store";
import {
  type DecklistEntry,
  selectSelectedDeckIds,
} from "@/store/selectors/deck-collection";

const AUTO_EXPAND_DELAY_MS = 400;

type DraggedDeck = Extract<DecklistEntry, { type: "deck" }>["deck"];

export type DragData = { deck: DraggedDeck; deckIds: Id[] };

export type DropData = { folderId: string | null };

export function useDeckDraggable(deck: DraggedDeck) {
  const selectedDeckIds = useStore(selectSelectedDeckIds);
  const deckIds = selectedDeckIds.includes(deck.id)
    ? selectedDeckIds
    : [deck.id];

  const { isDragging, listeners, setNodeRef } = useDraggable({
    data: { deck, deckIds } satisfies DragData,
    id: deck.id,
  });

  return { dragging: isDragging, listeners, ref: setNodeRef };
}

export type FolderDroppableOptions = {
  expanded?: boolean;
  folderId: string | null;
  id: string;
};

export function useFolderDroppable(options: FolderDroppableOptions) {
  const { expanded = true, folderId, id } = options;

  const target = useIsFolderDropTarget(folderId);

  const toggleFolderExpanded = useStore((state) => state.toggleFolderExpanded);

  const { isOver, setNodeRef } = useDroppable({
    data: { folderId } satisfies DropData,
    id,
  });

  useEffect(() => {
    if (!isOver || expanded || folderId == null) return;

    const timer = setTimeout(
      () => toggleFolderExpanded(folderId),
      AUTO_EXPAND_DELAY_MS,
    );

    return () => clearTimeout(timer);
  }, [expanded, folderId, isOver, toggleFolderExpanded]);

  return { ref: setNodeRef, target };
}

export function useIsFolderDropTarget(folderId: string | null) {
  const { over } = useDndContext();
  return !!over && (over.data.current as DropData).folderId === folderId;
}
