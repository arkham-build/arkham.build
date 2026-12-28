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
import { FolderFields } from "./folder-fields";
import css from "./folder-dialog.module.css";

type Props = {
  folder?: Folder;
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

export function FolderDialog(props: Props) {
  const { onOpenChange, open } = props;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <FolderModal {...props} />
      </DialogContent>
    </Dialog>
  );
}

function FolderModal(props: Props) {
  const { folder, onOpenChange } = props;

  const { t } = useTranslation();
  const toast = useToast();
  const client = useHttpClient();

  const folderTree = useStore(selectFolderTree);
  const moveDecksToNewFolder = useStore((state) => state.moveDecksToNewFolder);
  const updateFolder = useStore((state) => state.updateFolder);

  const parentOptions = [];
  let skipDepth: number | undefined;

  for (const item of folderTree) {
    if (skipDepth != null && item.depth > skipDepth) continue;
    skipDepth = item.folder.id === folder?.id ? item.depth : undefined;
    if (skipDepth == null) parentOptions.push(item);
  }

  const onSubmit = async (evt: React.SubmitEvent<HTMLFormElement>) => {
    evt.preventDefault();

    const formData = new FormData(evt.currentTarget);
    onOpenChange(false);

    const values = {
      name: (formData.get("name") as string).trim(),
      color: (formData.get("color") as string) || undefined,
      parent_id: (formData.get("parent") as string) || undefined,
    };

    try {
      if (folder) {
        await updateFolder(client, folder.id, values);
      } else {
        await moveDecksToNewFolder(client, [], values);
      }
    } catch (err) {
      toast.show({
        children: t(
          folder
            ? "deck_collection.folder.edit_error"
            : "deck_collection.folder.create_error",
          { error: (err as Error).message },
        ),
        variant: "error",
      });
    }
  };

  return (
    <Modal data-testid="folder-modal">
      <ModalInner size="28rem">
        <ModalActions />
        <DefaultModalContent
          title={t(
            folder
              ? "deck_collection.folder.edit"
              : "deck_collection.folder.create",
          )}
        >
          <form className={css["form"]} onSubmit={onSubmit}>
            <FolderFields
              defaultParentId={folder?.parent_id}
              folder={folder}
              parentOptions={parentOptions}
            />
            <Button data-testid="folder-submit" type="submit" variant="primary">
              {t("deck_collection.folder.save")}
            </Button>
          </form>
        </DefaultModalContent>
      </ModalInner>
    </Modal>
  );
}
