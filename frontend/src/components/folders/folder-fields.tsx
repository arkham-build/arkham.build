import { FOLDER_NAME_MAX_LENGTH } from "@arkham-build/shared";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import type { FolderTreeItem } from "@/store/selectors/deck-collection";
import type { Folder } from "@/store/slices/data.types";
import { DEFAULT_FOLDER_COLOR, FOLDER_COLORS } from "./folder-colors";
import css from "./folder-fields.module.css";

type Props = {
  defaultParentId?: string;
  folder?: Folder;
  parentOptions?: FolderTreeItem[];
};

export function FolderFields(props: Props) {
  const { defaultParentId, folder, parentOptions } = props;

  const { t } = useTranslation();
  const fieldId = useId();

  const defaultColor = folder?.color ?? DEFAULT_FOLDER_COLOR;

  return (
    <div className={css["fields"]}>
      <Field full>
        <FieldLabel htmlFor={`${fieldId}-name`}>
          {t("deck_collection.folder.name")}
        </FieldLabel>
        <input
          defaultValue={folder?.name}
          id={`${fieldId}-name`}
          maxLength={FOLDER_NAME_MAX_LENGTH}
          name="name"
          pattern=".*\S.*"
          required
        />
      </Field>
      {parentOptions && (
        <Field full>
          <FieldLabel htmlFor={`${fieldId}-parent`}>
            {t("deck_collection.folder.parent")}
          </FieldLabel>
          <Select
            defaultValue={defaultParentId ?? ""}
            emptyLabel={t("common.none")}
            id={`${fieldId}-parent`}
            name="parent"
            options={parentOptions.map(({ depth, folder }) => ({
              label: `${"\u00a0\u00a0".repeat(depth)}${folder.name}`,
              value: folder.id,
            }))}
          />
        </Field>
      )}
      <fieldset className={css["colors"]}>
        <legend className={css["colors-legend"]}>
          {t("deck_collection.folder.color")}
        </legend>
        <div className={css["palette"]}>
          {FOLDER_COLORS.map(({ label, value }) => (
            <label
              className={css["swatch"]}
              key={value}
              style={{ "--folder-color": value } as React.CSSProperties}
            >
              <input
                aria-label={label}
                className="sr-only"
                defaultChecked={value === defaultColor}
                name="color"
                type="radio"
                value={value}
              />
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
