import { FolderPlusIcon, FolderXIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useStore } from "@/store";
import type { FolderTreeItem } from "@/store/selectors/deck-collection";
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import { cx } from "@/utils/cx";
import { FolderFields } from "./folder-fields";
import { FolderIcon } from "./folder-icon";
import css from "./move-to-folder-form.module.css";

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
  defaultParentId?: string;
  noFolderLabel: string;
  onMove: (folderId: string | null) => void;
  targets: FolderTreeItem[];
};

export function MoveToFolderForm(props: Props) {
  const { defaultParentId, noFolderLabel, onMove, targets } = props;

  const { t } = useTranslation();

  const [target, setTarget] = useState<MoveTarget>();

  const createFolder = useStore((state) => state.createFolder);

  const onSubmit = (evt: React.FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    if (target === undefined) return;

    if (target !== NEW_FOLDER) {
      onMove(target);
      return;
    }

    const formData = new FormData(evt.currentTarget);
    const folderId = createFolder({
      name: formData.get("name") as string,
      color: formData.get("color") as string,
      parent_id: (formData.get("parent") as string) || undefined,
    });

    onMove(folderId);
  };

  const options: MoveOption[] = [
    {
      depth: 0,
      icon: <FolderXIcon />,
      label: noFolderLabel,
      value: null,
    },
    ...targets.map(({ depth, folder }) => ({
      color: folder.color,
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
              )}
              data-testid={`move-target-${option.label}`}
              style={{ "--folder-color": option.color } as React.CSSProperties}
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
            defaultParentId={defaultParentId}
            parentOptions={targets.filter(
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
  );
}
