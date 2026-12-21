import type { Id } from "@arkham-build/shared";
import { useStore } from "@/store";
import {
  selectDeckFolderId,
  selectIsDeckArchived,
} from "@/store/selectors/decks";
import type { Folder } from "@/store/slices/data.types";
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import { Tag } from "../ui/tag";
import { FolderIcon } from "./folder-icon";

type Props = {
  deckId: Id;
};

export function FolderTag({ deckId }: Props) {
  const folder = useStore((state) => {
    const deckFolder = selectDeckFolderId(state, deckId);
    if (!deckFolder) return null;
    return state.data.folders[deckFolder] || null;
  });

  const archiveFolder = useStore((state) =>
    selectIsDeckArchived(state, deckId)
      ? state.data.folders[ARCHIVE_FOLDER_ID]
      : undefined,
  );

  return (
    <>
      {archiveFolder && archiveFolder.id !== folder?.id && (
        <FolderTagItem folder={archiveFolder} />
      )}
      {folder && <FolderTagItem folder={folder} />}
    </>
  );
}

function FolderTagItem({ folder }: { folder: Folder }) {
  return (
    <Tag as="li" size="xs">
      <FolderIcon folder={folder} />
      {folder.name}
    </Tag>
  );
}
