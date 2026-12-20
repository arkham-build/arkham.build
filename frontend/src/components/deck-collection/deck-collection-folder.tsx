import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "@/store";
import type { Folder } from "@/store/slices/data.types";
import { FolderIcon } from "../folders/folder-icon";
import css from "./deck-collection-folder.module.css";

type Props = {
  count: number;
  expanded: boolean;
  folder: Folder;
  selectControl?: React.ReactNode;
};

export function DeckCollectionFolder(props: Props) {
  const { count, expanded, folder, selectControl } = props;

  const { t } = useTranslation();
  const toggleFolderExpanded = useStore((state) => state.toggleFolderExpanded);

  return (
    <div
      className={css["folder"]}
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
    </div>
  );
}
