import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DefaultModalContent,
  Modal,
  ModalActions,
  ModalInner,
} from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast.hooks";
import { useStore } from "@/store";
import { selectFolderTree } from "@/store/selectors/deck-collection";
import { useHttpClient } from "@/store/services/http-client.context";
import type { Folder } from "@/store/slices/data.types";
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import css from "./edit-folder-dialog.module.css";
import { FolderFields } from "./folder-fields";

type Props = {
  folder: Folder;
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

export function EditFolderDialog(props: Props) {
  const { onOpenChange, open } = props;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <EditFolderModal {...props} />
      </DialogContent>
    </Dialog>
  );
}

function EditFolderModal(props: Props) {
  const { folder, onOpenChange } = props;

  const { t } = useTranslation();
  const toast = useToast();
  const client = useHttpClient();

  const folderTree = useStore(selectFolderTree);
  const updateFolder = useStore((state) => state.updateFolder);

  const parentOptions = [];
  let skipDepth: number | undefined;

  for (const item of folderTree) {
    if (skipDepth != null && item.depth > skipDepth) continue;
    skipDepth = item.folder.id === folder.id ? item.depth : undefined;
    if (skipDepth == null && item.folder.id !== ARCHIVE_FOLDER_ID) {
      parentOptions.push(item);
    }
  }

  const onSubmit = async (evt: React.FormEvent<HTMLFormElement>) => {
    evt.preventDefault();

    const formData = new FormData(evt.currentTarget);
    onOpenChange(false);

    try {
      await updateFolder(client, folder.id, {
        name: (formData.get("name") as string).trim(),
        color: (formData.get("color") as string | null) ?? folder.color,
        parent_id: (formData.get("parent") as string) || undefined,
      });
    } catch (err) {
      toast.show({
        children: t("deck_collection.folder.edit_error", {
          error: (err as Error).message,
        }),
        variant: "error",
      });
    }
  };

  return (
    <Modal data-testid="edit-folder-modal">
      <ModalInner size="28rem">
        <ModalActions />
        <DefaultModalContent title={t("deck_collection.folder.edit")}>
          <form className={css["form"]} onSubmit={onSubmit}>
            <FolderFields
              defaultParentId={folder.parent_id}
              folder={folder}
              parentOptions={parentOptions}
            />
            <Button
              data-testid="edit-folder-submit"
              type="submit"
              variant="primary"
            >
              {t("deck_collection.folder.save")}
            </Button>
          </form>
        </DefaultModalContent>
      </ModalInner>
    </Modal>
  );
}
