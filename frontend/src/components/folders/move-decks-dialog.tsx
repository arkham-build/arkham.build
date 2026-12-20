import type { Id } from "@arkham-build/shared";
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
import { selectFolderTree } from "@/store/selectors/deck-collection";
import { useHttpClient } from "@/store/services/http-client.context";
import { MoveToFolderForm } from "./move-to-folder-form";

type Props = {
  deckIds: Id[];
  onMoved?: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

export function MoveDecksDialog(props: Props) {
  const { deckIds, onMoved, onOpenChange, open } = props;

  const { t } = useTranslation();
  const toast = useToast();
  const client = useHttpClient();

  const folderTree = useStore(selectFolderTree);
  const setDecksFolder = useStore((state) => state.setDecksFolder);

  const moveTo = async (folderId: string | null) => {
    onOpenChange(false);

    try {
      await setDecksFolder(client, deckIds, folderId);
      onMoved?.();
    } catch (err) {
      toast.show({
        children: t("deck_collection.selection.move_error", {
          error: (err as Error).message,
        }),
        variant: "error",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <Modal data-testid="move-decks-modal">
          <ModalInner size="28rem">
            <ModalActions />
            <DefaultModalContent
              title={t("deck_collection.selection.move_title", {
                count: deckIds.length,
              })}
            >
              <MoveToFolderForm
                noFolderLabel={t("deck_collection.selection.move_no_folder")}
                onMove={moveTo}
                targets={folderTree}
              />
            </DefaultModalContent>
          </ModalInner>
        </Modal>
      </DialogContent>
    </Dialog>
  );
}
