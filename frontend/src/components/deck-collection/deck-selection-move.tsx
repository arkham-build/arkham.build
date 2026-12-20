import { FOLDER_NAME_MAX_LENGTH, type Id } from "@arkham-build/shared";
import { FolderInputIcon, FolderPlusIcon, FolderXIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { FolderIcon } from "@/components/folders/folder-icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  DefaultModalContent,
  Modal,
  ModalActions,
  ModalInner,
} from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast.hooks";
import { useStore } from "@/store";
import { selectFolderTree } from "@/store/selectors/deck-collection";
import { useHttpClient } from "@/store/services/http-client.context";
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import { cx } from "@/utils/cx";
import css from "./deck-selection-move.module.css";

const FOLDER_COLORS = [
  { faction: "neutral", value: "var(--palette-1)" },
  { faction: "guardian", value: "var(--guardian-dark)" },
  { faction: "seeker", value: "var(--seeker-dark)" },
  { faction: "rogue", value: "var(--rogue-dark)" },
  { faction: "mystic", value: "var(--mystic-dark)" },
  { faction: "survivor", value: "var(--survivor-dark)" },
];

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
};

export function DeckSelectionMove({ deckIds }: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useHttpClient();

  const [open, setOpen] = useState(false);

  const setDecksFolder = useStore((state) => state.setDecksFolder);
  const setAllDecksSelected = useStore((state) => state.setAllDecksSelected);

  const moveTo = async (folderId: string | null) => {
    setOpen(false);

    try {
      await setDecksFolder(client, deckIds, folderId);
      setAllDecksSelected(false);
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          data-testid="collection-selection-move"
          size="sm"
          variant="bare"
        >
          <FolderInputIcon />
          {t("deck_collection.selection.move")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <Modal data-testid="collection-move-modal">
          <ModalInner size="28rem">
            <ModalActions />
            <DefaultModalContent
              title={t("deck_collection.selection.move_title", {
                count: deckIds.length,
              })}
            >
              <MoveDecksForm onMove={moveTo} />
            </DefaultModalContent>
          </ModalInner>
        </Modal>
      </DialogContent>
    </Dialog>
  );
}

function MoveDecksForm({
  onMove,
}: {
  onMove: (folderId: string | null) => Promise<void>;
}) {
  const { t } = useTranslation();
  const formId = useId();

  const [target, setTarget] = useState<MoveTarget>();

  const folderTree = useStore(selectFolderTree);
  const createFolder = useStore((state) => state.createFolder);

  const onSubmit = (evt: React.FormEvent<HTMLFormElement>) => {
    evt.preventDefault();
    if (target === undefined) return;

    if (target !== NEW_FOLDER) {
      void onMove(target);
      return;
    }

    const formData = new FormData(evt.currentTarget);
    const folderId = createFolder({
      name: formData.get("name") as string,
      color: formData.get("color") as string,
      parent_id: (formData.get("parent") as string) || undefined,
    });

    void onMove(folderId);
  };

  const options: MoveOption[] = [
    {
      depth: 0,
      icon: <FolderXIcon />,
      label: t("deck_collection.selection.move_no_folder"),
      value: null,
    },
    ...folderTree.map(({ depth, folder }) => ({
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
              data-testid={`collection-move-folder-${option.label}`}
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
          <Field full>
            <FieldLabel htmlFor={`${formId}-name`}>
              {t("deck_collection.selection.move_folder_name")}
            </FieldLabel>
            <input
              id={`${formId}-name`}
              maxLength={FOLDER_NAME_MAX_LENGTH}
              name="name"
              required
            />
          </Field>
          <Field full>
            <FieldLabel htmlFor={`${formId}-parent`}>
              {t("deck_collection.selection.move_parent")}
            </FieldLabel>
            <Select
              emptyLabel={t("common.none")}
              id={`${formId}-parent`}
              name="parent"
              options={folderTree
                .filter(({ folder }) => folder.id !== ARCHIVE_FOLDER_ID)
                .map(({ depth, folder }) => ({
                  label: `${"  ".repeat(depth)}${folder.name}`,
                  value: folder.id,
                }))}
            />
          </Field>
          <fieldset className={css["colors"]}>
            <legend className={css["colors-legend"]}>
              {t("deck_collection.selection.move_color")}
            </legend>
            {FOLDER_COLORS.map(({ faction, value }, index) => (
              <label
                className={css["swatch"]}
                key={value}
                style={{ "--folder-color": value } as React.CSSProperties}
              >
                <input
                  aria-label={t(`common.factions.${faction}`)}
                  className="sr-only"
                  defaultChecked={index === 0}
                  name="color"
                  type="radio"
                  value={value}
                />
              </label>
            ))}
          </fieldset>
        </div>
      )}

      <Button
        data-testid="collection-move-submit"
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
