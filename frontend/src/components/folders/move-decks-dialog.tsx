import type { Id } from "@arkham-build/shared";
import { FolderPlusIcon, FolderXIcon } from "lucide-react";
import { useState } from "react";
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
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import { cx } from "@/utils/cx";
import css from "./move-decks-dialog.module.css";
import { getFolderColor } from "./folder-colors";
import { FolderFields } from "./folder-fields";
import { FolderIcon } from "./folder-icon";

const NEW_FOLDER = Symbol("new-folder");

type MoveTarget = string | null | typeof NEW_FOLDER;

type MoveOption = {
  color?: string;
  depth: number;
  icon: React.ReactNode;
  label: string;
  value: MoveTarget;
};

type Props = {
  deckIds: Id[];
  onMoved?: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

export function MoveDecksDialog(props: Props) {
  const { open, onOpenChange } = props;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <MoveDecksModal {...props} />
      </DialogContent>
    </Dialog>
  );
}

function MoveDecksModal(props: Props) {
  const { deckIds, onMoved, onOpenChange } = props;

  const { t } = useTranslation();
  const toast = useToast();
  const client = useHttpClient();

  const [target, setTarget] = useState<MoveTarget>();

  const folderTree = useStore(selectFolderTree);
  const moveDecksToNewFolder = useStore((state) => state.moveDecksToNewFolder);
  const setDecksFolder = useStore((state) => state.setDecksFolder);

  const onSubmit = async (evt: React.FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    if (target === undefined) return;

    const formData = new FormData(evt.currentTarget);
    onOpenChange(false);

    try {
      if (target === NEW_FOLDER) {
        await moveDecksToNewFolder(client, deckIds, {
          name: (formData.get("name") as string).trim(),
          color: (formData.get("color") as string) || undefined,
          parent_id: (formData.get("parent") as string) || undefined,
        });
      } else {
        await setDecksFolder(client, deckIds, target);
      }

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

  const options: MoveOption[] = [
    {
      depth: 0,
      icon: <FolderXIcon />,
      label: t("deck_collection.selection.move_no_folder"),
      value: null,
    },
    ...folderTree.map(({ depth, folder }) => ({
      color: getFolderColor(folder),
      depth,
      icon: <FolderIcon folder={folder} />,
      label: folder.name,
      value: folder.id,
    })),
    {
      depth: 0,
      icon: <FolderPlusIcon />,
      label: t("deck_collection.selection.move_new_folder"),
      value: NEW_FOLDER,
    },
  ];

  return (
    <Modal data-testid="move-decks-modal">
      <ModalInner size="28rem">
        <ModalActions />
        <DefaultModalContent
          title={t("deck_collection.selection.move_title", {
            count: deckIds.length,
          })}
        >
          <form className={css["form"]} onSubmit={onSubmit}>
            <ul className={css["folders"]}>
              {options.map((option) => (
                <li
                  key={String(option.value)}
                  style={{ "--depth": option.depth } as React.CSSProperties}
                >
                  <label
                    className={cx(
                      css["folder"],
                      option.value === NEW_FOLDER && css["new"],
                      option.value === null && css["no-folder"],
                    )}
                    data-testid={`move-target-${option.label}`}
                    style={
                      { "--folder-color": option.color } as React.CSSProperties
                    }
                  >
                    <input
                      checked={target === option.value}
                      className="sr-only"
                      name="target"
                      onChange={() => setTarget(option.value)}
                      type="radio"
                    />
                    {option.icon}
                    {option.label}
                  </label>
                </li>
              ))}
            </ul>

            {target === NEW_FOLDER && (
              <div className={css["new-folder"]}>
                <FolderFields
                  parentOptions={folderTree.filter(
                    ({ folder }) => folder.id !== ARCHIVE_FOLDER_ID,
                  )}
                />
              </div>
            )}

            <Button
              data-testid="move-submit"
              disabled={target === undefined}
              type="submit"
              variant="primary"
            >
              {t(
                target === NEW_FOLDER
                  ? "deck_collection.selection.move_create"
                  : "deck_collection.selection.move",
              )}
            </Button>
          </form>
        </DefaultModalContent>
      </ModalInner>
    </Modal>
  );
}
