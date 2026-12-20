import { useTranslation } from "react-i18next";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DefaultModalContent,
  Modal,
  ModalActions,
  ModalInner,
} from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast.hooks";
import { useStore } from "@/store";
import {
  excludeFolderSubtree,
  selectFolderTree,
} from "@/store/selectors/deck-collection";
import { useHttpClient } from "@/store/services/http-client.context";
import type { Folder } from "@/store/slices/data.types";
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import { MoveToFolderForm } from "./move-to-folder-form";

type Props = {
  folder: Folder;
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

export function MoveFolderDialog(props: Props) {
  const { folder, onOpenChange, open } = props;

  const { t } = useTranslation();
  const toast = useToast();
  const client = useHttpClient();

  const folderTree = useStore(selectFolderTree);
  const updateFolder = useStore((state) => state.updateFolder);

  const targets = excludeFolderSubtree(folderTree, folder.id).filter(
    (item) => item.folder.id !== ARCHIVE_FOLDER_ID,
  );

  const moveTo = async (parentId: string | null) => {
    onOpenChange(false);

    try {
      await updateFolder(client, folder.id, {
        parent_id: parentId ?? undefined,
      });
    } catch (err) {
      toast.show({
        children: t("deck_collection.folder.move_error", {
          error: (err as Error).message,
        }),
        variant: "error",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <Modal data-testid="move-folder-modal">
          <ModalInner size="28rem">
            <ModalActions />
            <DefaultModalContent
              title={t("deck_collection.folder.move_title", {
                name: folder.name,
              })}
            >
              <MoveToFolderForm
                defaultParentId={folder.parent_id}
                noFolderLabel={t("deck_collection.folder.top_level")}
                onMove={moveTo}
                targets={targets}
              />
            </DefaultModalContent>
          </ModalInner>
        </Modal>
      </DialogContent>
    </Dialog>
  );
}
