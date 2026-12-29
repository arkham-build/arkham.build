import { LoaderCircleIcon } from "lucide-react";
import { useId } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast.hooks";
import {
  useImportDeckMutation,
  useImportFromFilesMutation,
} from "@/queries/mutations/decks";
import css from "./deck-collection.module.css";

type ArkhamDbImportFormProps = {
  onImported: () => void;
};

export function ArkhamDbImportForm(props: ArkhamDbImportFormProps) {
  const { onImported } = props;
  const { t } = useTranslation();
  const inputId = useId();
  const { importDeck, isPending } = useImportDeck();

  const onFormSubmit = async (evt: React.SubmitEvent<HTMLFormElement>) => {
    evt.preventDefault();

    const value = new FormData(evt.currentTarget).get("deck-id");
    const input = typeof value === "string" ? value : "";

    try {
      await importDeck(input);
      onImported();
    } catch {
      return;
    }
  };

  return (
    <form className={css["import"]} onSubmit={onFormSubmit}>
      <header>
        <h3>{t("deck_collection.import_arkhamdb")}</h3>
      </header>
      <Field
        full
        helpText={
          <Trans
            i18nKey="deck_collection.import_arkhamdb_help"
            t={t}
            components={{
              strong: <strong />,
              settings_link: <Link href="/settings" />,
            }}
          />
        }
      >
        <label className="sr-only" htmlFor={inputId}>
          {t("deck_collection.deck_url_or_id")}
        </label>
        <input
          autoComplete="off"
          data-1p-ignore=""
          data-testid="import-input"
          id={inputId}
          name="deck-id"
          placeholder="https://arkhamdb.com/deck/view/123456"
          required
          type="text"
        />
      </Field>
      <footer className={css["import-footer"]}>
        <Button data-testid="import-submit" disabled={isPending} type="submit">
          {t("deck_collection.import")}
        </Button>
        {isPending && <LoaderCircleIcon className="spin" />}
      </footer>
    </form>
  );
}

function useImportDeck() {
  const { t } = useTranslation();
  const toast = useToast();
  const importDeckMutation = useImportDeckMutation();

  const importDeck = async (input: string) => {
    const toastId = toast.show({
      children: t("deck_collection.import_loading"),
      variant: "loading",
    });

    try {
      await importDeckMutation.mutateAsync(input);
      toast.dismiss(toastId);
    } catch (error) {
      toast.dismiss(toastId);
      toast.show({
        children: t("deck_collection.import_error", {
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        variant: "error",
      });

      throw error;
    }
  };

  return {
    importDeck,
    isPending: importDeckMutation.isPending,
  };
}

type DeckJsonImportInputProps = {
  id: string;
  onImported?: () => void;
};

export function DeckJsonImportInput(props: DeckJsonImportInputProps) {
  const { id, onImported } = props;

  const { t } = useTranslation();
  const toast = useToast();
  const importDecksMutation = useImportFromFilesMutation();

  const onChange = async (evt: React.ChangeEvent<HTMLInputElement>) => {
    const input = evt.currentTarget;
    const files = Array.from(input.files ?? []);
    if (!files.length) return;

    const toastId = toast.show({
      children: t("deck_collection.import_loading"),
      variant: "loading",
    });

    try {
      await importDecksMutation.mutateAsync(files);
    } catch (error) {
      toast.show({
        children: t("deck_collection.import_error", {
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        variant: "error",
      });
    }

    input.value = "";
    onImported?.();
    toast.dismiss(toastId);
  };

  return (
    <input
      className="sr-only"
      accept="application/json"
      id={id}
      type="file"
      multiple
      onChange={onChange}
    />
  );
}
