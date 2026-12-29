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
import {
  selectFolderHierarchy,
  selectFolderTree,
} from "@/store/selectors/deck-collection";
import { useHttpClient } from "@/store/services/http-client.context";
import type { Folder } from "@/store/slices/data.types";
import { cx } from "@/utils/cx";
import css from "./move-decks-dialog.module.css";
import { getFolderTint } from "./folder-colors";
import { FolderFields } from "./folder-fields";
import { FolderIcon } from "./folder-icon";

const NEW_FOLDER = Symbol("new-folder");

type MoveTarget = string | null | typeof NEW_FOLDER;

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
  const { childrenByParentId } = useStore(selectFolderHierarchy);
  const moveDecksToNewFolder = useStore((state) => state.moveDecksToNewFolder);
  const setDecksFolder = useStore((state) => state.setDecksFolder);

  const onSubmit = async (evt: React.SubmitEvent<HTMLFormElement>) => {
    evt.preventDefault();
    if (target === undefined) return;

    const formData = new FormData(evt.currentTarget);
    onOpenChange(false);
    onMoved?.();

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
    } catch (err) {
      toast.show({
        children: t("deck_collection.move.error", {
          error: (err as Error).message,
        }),
        variant: "error",
      });
    }
  };

  const renderOption = (
    value: MoveTarget,
    label: string,
    icon: React.ReactNode,
    className?: string,
  ) => (
    <label
      className={cx(css["folder"], className)}
      data-testid={`move-target-${label}`}
    >
      <input
        checked={target === value}
        className="sr-only"
        name="target"
        onChange={() => setTarget(value)}
        type="radio"
      />
      {icon}
      {label}
    </label>
  );

  const renderFolder = (folder: Folder) => {
    const children = childrenByParentId[folder.id] ?? [];

    return (
      <li
        key={folder.id}
        style={
          { "--folder-tint": getFolderTint(folder) } as React.CSSProperties
        }
      >
        {renderOption(folder.id, folder.name, <FolderIcon folder={folder} />)}
        {children.length > 0 && (
          <ul className={css["children"]}>{children.map(renderFolder)}</ul>
        )}
      </li>
    );
  };

  return (
    <Modal data-testid="move-decks-modal">
      <ModalInner size="28rem">
        <ModalActions />
        <DefaultModalContent
          title={t("deck_collection.move.title", {
            count: deckIds.length,
          })}
        >
          <form className={css["form"]} onSubmit={onSubmit}>
            <ul className={css["folders"]}>
              <li>
                {renderOption(
                  null,
                  t("deck_collection.folder.none"),
                  <FolderXIcon />,
                  css["no-folder"],
                )}
              </li>
              {childrenByParentId[""]?.map(renderFolder)}
              <li>
                {renderOption(
                  NEW_FOLDER,
                  t("deck_collection.move.new_folder"),
                  <FolderPlusIcon />,
                  css["new"],
                )}
              </li>
            </ul>

            {target === NEW_FOLDER && (
              <div className={css["new-folder"]}>
                <FolderFields parentOptions={folderTree} />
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
                  ? "deck_collection.move.create"
                  : "deck_collection.move.action",
              )}
            </Button>
          </form>
        </DefaultModalContent>
      </ModalInner>
    </Modal>
  );
}
