import {
  CloudDownloadIcon,
  EllipsisIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownButton,
  DropdownItem,
  DropdownMenu,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast.hooks";
import { useDeleteAllDecksMutation } from "@/queries/mutations/decks";
import { useStore } from "@/store";
import { selectSession } from "@/store/selectors/auth";
import {
  ArkhamDbImportForm,
  DeckJsonImportInput,
} from "./deck-collection-import";

type Props = {
  showDeleteAll?: boolean;
};

export function DeckCollectionActionsMenu(props: Props) {
  const { showDeleteAll } = props;

  const { t } = useTranslation();
  const toast = useToast();
  const jsonImportId = useId();

  const [open, setOpen] = useState(false);
  const [arkhamDbOpen, setArkhamDbOpen] = useState(false);

  const session = useStore(selectSession);

  const onOpenChange = (value: boolean) => {
    setOpen(value);
    if (!value) setArkhamDbOpen(false);
  };

  const onImported = () => onOpenChange(false);

  const deleteAllDecksMutation = useDeleteAllDecksMutation();

  const onDeleteAll = async () => {
    const confirmed = confirm(t("deck_collection.delete_all_confirm"));
    if (!confirmed) return;

    onOpenChange(false);

    const toastId = toast.show({
      children: t("deck_collection.delete_all_loading"),
      variant: "loading",
    });

    try {
      await deleteAllDecksMutation.mutateAsync();
      toast.dismiss(toastId);
    } catch (err) {
      toast.dismiss(toastId);
      toast.show({
        children: t("deck_collection.delete_all_error", {
          error: (err as Error)?.message,
        }),
        variant: "error",
      });
    }
  };

  return (
    <>
      <DeckJsonImportInput id={jsonImportId} onImported={onImported} />
      <Popover onOpenChange={onOpenChange} open={open}>
        <PopoverTrigger asChild>
          <Button
            variant="bare"
            data-testid="collection-more-actions"
            iconOnly
            aria-label={t("common.more_actions")}
          >
            <EllipsisIcon />
          </Button>
        </PopoverTrigger>
        <PopoverContent>
          <DropdownMenu>
            <DropdownItem>
              <Button
                as="label"
                data-testid="collection-import-button"
                htmlFor={jsonImportId}
                full
                variant="bare"
              >
                <UploadIcon /> {t("deck_collection.import_json")}
              </Button>
            </DropdownItem>
            {!session && (
              <Popover
                hoverDisabled
                onOpenChange={setArkhamDbOpen}
                open={arkhamDbOpen}
                placement="right-start"
              >
                <PopoverTrigger asChild>
                  <DropdownButton
                    data-testid="import-trigger"
                    full
                    variant="bare"
                  >
                    <CloudDownloadIcon /> {t("deck_collection.import_arkhamdb")}
                  </DropdownButton>
                </PopoverTrigger>
                <PopoverContent>
                  <ArkhamDbImportForm onImported={onImported} />
                </PopoverContent>
              </Popover>
            )}
            {showDeleteAll && (
              <DropdownButton
                data-testid="collection-delete-all"
                onClick={onDeleteAll}
                full
                variant="bare"
              >
                <Trash2Icon /> {t("deck_collection.delete_all")}
              </DropdownButton>
            )}
          </DropdownMenu>
        </PopoverContent>
      </Popover>
    </>
  );
}
