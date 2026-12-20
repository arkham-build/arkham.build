import {
  ChevronDownIcon,
  ChevronRightIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "@/store";
import { useHttpClient } from "@/store/services/http-client.context";
import type { Folder } from "@/store/slices/data.types";
import { cx } from "@/utils/cx";
import { EditFolderDialog } from "../folders/edit-folder-dialog";
import { DEFAULT_FOLDER_COLOR } from "../folders/folder-colors";
import { FolderIcon } from "../folders/folder-icon";
import { Button } from "../ui/button";
import { useToast } from "../ui/toast.hooks";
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

  const [editOpen, setEditOpen] = useState(false);

  const toggleFolderExpanded = useStore((state) => state.toggleFolderExpanded);
  const deleteFolder = useStore((state) => state.deleteFolder);

  const onDelete = async () => {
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
      className={cx(
        css["folder"],
        editable && css["editable"],
        folder.color !== DEFAULT_FOLDER_COLOR && css["muted"],
      )}
      data-testid={`collection-folder-${folder.name}`}
      style={{ "--folder-color": folder.color } as React.CSSProperties}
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
        <span className={css["icon-slot"]}>
          {selectControl || <FolderIcon folder={folder} />}
        </span>
        {folder.name}
      </span>
      <span className={css["count"]}>
        {t("deck_collection.count", { count })}
      </span>
      {editable && (
        <span className={css["actions"]}>
          <Button
            aria-label={t("deck_collection.folder.edit")}
            data-testid="folder-action-edit"
            iconOnly
            onClick={() => setEditOpen(true)}
            tooltip={t("deck_collection.folder.edit")}
          >
            <PencilIcon />
          </Button>
          <Button
            aria-label={t("deck_collection.folder.delete")}
            data-testid="folder-action-delete"
            iconOnly
            onClick={onDelete}
            tooltip={t("deck_collection.folder.delete")}
          >
            <Trash2Icon />
          </Button>
          <EditFolderDialog
            folder={folder}
            onOpenChange={setEditOpen}
            open={editOpen}
          />
        </span>
      )}
    </div>
  );
}
