import {
  ChevronDownIcon,
  ChevronRightIcon,
  EllipsisIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "@/store";
import { useHttpClient } from "@/store/services/http-client.context";
import type { Folder } from "@/store/slices/data.types";
import { cx } from "@/utils/cx";
import { FolderDialog } from "../folders/folder-dialog";
import { getFolderTint } from "../folders/folder-colors";
import { FolderIcon } from "../folders/folder-icon";
import { Button } from "../ui/button";
import { DropdownButton, DropdownMenu } from "../ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { useToast } from "../ui/toast.hooks";
import { useIsFolderDropTarget } from "./deck-collection-dnd.hooks";
import css from "./deck-collection-folder.module.css";

type Props = {
  count: number;
  editable: boolean;
  expanded: boolean;
  folder: Folder;
  selectControl?: React.ReactNode;
};

export function DeckCollectionFolder(props: Props) {
  const { count, editable, expanded, folder, selectControl } = props;

  const { t } = useTranslation();
  const toast = useToast();
  const client = useHttpClient();

  const [actionsOpen, setActionsOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const toggleFolderExpanded = useStore((state) => state.toggleFolderExpanded);
  const deleteFolder = useStore((state) => state.deleteFolder);

  const dropTarget = useIsFolderDropTarget(folder.id);

  const onDelete = async () => {
    setActionsOpen(false);
    const confirmed = confirm(
      t("deck_collection.folder.delete_confirm", { name: folder.name }),
    );
    if (!confirmed) return;

    try {
      await deleteFolder(client, folder.id);
    } catch (err) {
      toast.show({
        children: t("deck_collection.folder.delete_error", {
          error: (err as Error).message,
        }),
        variant: "error",
      });
    }
  };

  return (
    <div
      className={cx(css["folder"], dropTarget && css["drop-target"])}
      data-testid={`collection-folder-${folder.name}`}
      style={{ "--folder-tint": getFolderTint(folder) } as React.CSSProperties}
    >
      <button
        aria-expanded={expanded}
        aria-label={folder.name}
        className={css["toggle"]}
        onClick={() => toggleFolderExpanded(folder.id)}
        type="button"
      />
      <span className={css["row"]}>
        <figure>{expanded ? <ChevronDownIcon /> : <ChevronRightIcon />}</figure>
        <span
          className={cx(css["icon-slot"], !!selectControl && css["selectable"])}
        >
          {selectControl || <FolderIcon folder={folder} />}
        </span>
        {folder.name}
      </span>
      {editable ? (
        <>
          <Popover
            onOpenChange={setActionsOpen}
            open={actionsOpen}
            placement="bottom-end"
          >
            <PopoverTrigger asChild>
              <Button
                aria-label={`${t("common.more_actions")}: ${folder.name}`}
                className={css["actions"]}
                data-testid="folder-more-actions"
                iconOnly
                variant="bare"
              >
                <EllipsisIcon />
              </Button>
            </PopoverTrigger>
            <PopoverContent>
              <DropdownMenu>
                <DropdownButton
                  data-testid="folder-action-edit"
                  onClick={() => {
                    setActionsOpen(false);
                    setEditOpen(true);
                  }}
                >
                  <PencilIcon />
                  {t("deck_collection.folder.edit")}
                </DropdownButton>
                <DropdownButton
                  data-testid="folder-action-delete"
                  onClick={onDelete}
                >
                  <Trash2Icon />
                  {t("deck_collection.folder.delete")}
                </DropdownButton>
              </DropdownMenu>
            </PopoverContent>
          </Popover>
          <FolderDialog
            folder={folder}
            onOpenChange={setEditOpen}
            open={editOpen}
          />
        </>
      ) : (
        <Button
          className={cx(css["actions"], css["placeholder"])}
          iconOnly
          variant="bare"
        >
          <EllipsisIcon />
        </Button>
      )}
      <span className={css["count"]}>
        {t("deck_collection.count", { count })}
      </span>
    </div>
  );
}
