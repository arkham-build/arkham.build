import type { Deck, Id, StorageProvider } from "@arkham-build/shared";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { useToast } from "@/components/ui/toast.hooks";
import {
  useDeleteDeckMutation,
  useDeleteUpgradeMutation,
  useDuplicateDeckMutation,
  useUploadDeckToProviderMutation,
} from "@/queries/mutations/decks";
import { getStoreState, useStore } from "@/store";
import { formatDeckAsText, formatDeckShare } from "@/store/lib/deck-io";
import type { ResolvedDeck } from "@/store/lib/types";
import { selectIsDeckArchived } from "@/store/selectors/decks";
import { useHttpClient } from "@/store/services/http-client.context";
import { ARCHIVE_FOLDER_ID } from "@/utils/constants";
import { download } from "@/utils/download";

export function useDeleteDeck(options?: { redirect?: boolean }) {
  const redirect = options?.redirect ?? true;

  const toast = useToast();
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const deleteDeckMutation = useDeleteDeckMutation();

  return async (deckId: Id) => {
    const confirmed = confirm(t("deck.toasts.delete_confirm"));
    if (confirmed) {
      const toastId = toast.show({
        children: t("deck.toasts.delete_loading"),
      });

      try {
        await deleteDeckMutation.mutateAsync({
          deckId,
          onBeforeTransition: redirect ? () => navigate("~/") : undefined,
        });
        toast.dismiss(toastId);
      } catch (err) {
        toast.dismiss(toastId);
        toast.show({
          children: t("deck.toasts.delete_error", {
            error: (err as Error)?.message,
          }),
          variant: "error",
        });
      }
    }
  };
}

export function useDeleteUpgrade() {
  const toast = useToast();
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const deleteUpgradeMutation = useDeleteUpgradeMutation();

  return async (deckId: Id) => {
    const confirmed = confirm(t("deck.toasts.delete_upgrade_confirm"));
    if (confirmed) {
      const toastId = toast.show({
        children: t("deck.toasts.delete_upgrade_loading"),
      });

      try {
        await deleteUpgradeMutation.mutateAsync({
          deckId,
          onBeforeTransition: (id) => navigate(`/deck/view/${id}`),
        });
        toast.dismiss(toastId);
      } catch (err) {
        toast.dismiss(toastId);
        toast.show({
          children: t("deck.toasts.delete_upgrade_error", {
            error: (err as Error)?.message,
          }),
          variant: "error",
        });
      }
    }
  };
}

export function useUploadDeckToProvider() {
  const toast = useToast();
  const { t } = useTranslation();
  const [, navigate] = useLocation();

  const uploadDeckToProviderMutation = useUploadDeckToProviderMutation();

  return async (
    deckId: Id,
    provider: Extract<StorageProvider, "account" | "arkhamdb">,
  ) => {
    const providerLabel = t(`deck_edit.config.storage_provider.${provider}`);

    const toastId = toast.show({
      children: t("deck.toasts.upload_loading", { provider: providerLabel }),
      variant: "loading",
    });

    try {
      const id = await uploadDeckToProviderMutation.mutateAsync({
        deckId,
        provider,
      });
      toast.dismiss(toastId);
      if (id !== deckId) navigate(`/deck/view/${id}`, { replace: true });
    } catch (err) {
      toast.dismiss(toastId);

      toast.show({
        children: t("deck.toasts.upload_error", {
          provider: providerLabel,
          error: (err as Error)?.message,
        }),
        variant: "error",
      });
    }
  };
}

export function useDuplicateDeck() {
  const toast = useToast();
  const { t } = useTranslation();

  const [, navigate] = useLocation();
  const duplicateDeckMutation = useDuplicateDeckMutation();

  return async (deckId: Id) => {
    try {
      const id = await duplicateDeckMutation.mutateAsync({ id: deckId });
      navigate(`/deck/view/${id}`);
    } catch (err) {
      toast.show({
        children: t("deck.toasts.duplicate_error", {
          error: (err as Error)?.message,
        }),
        variant: "error",
      });
    }
  };
}

export function useExportJson() {
  const toast = useToast();
  const { t } = useTranslation();

  return (deck: Deck) => {
    try {
      download(
        JSON.stringify(formatDeckShare(deck), null, 2),
        `arkhambuild-${deck.id}.json`,
        "application/json",
      );
    } catch (err) {
      console.error(err);
      toast.show({
        duration: 3000,
        children: t("deck.toasts.export_error", {
          error: (err as Error)?.message,
        }),
        variant: "error",
      });
    }
  };
}

export function useExportText() {
  const { t } = useTranslation();
  const toast = useToast();

  return (deck: ResolvedDeck) => {
    try {
      download(
        formatDeckAsText(getStoreState(), deck),
        `arkhambuild-${deck.id}.md`,
        "text/markdown",
      );
    } catch (err) {
      console.error(err);
      toast.show({
        children: t("deck.toasts.export_error", {
          error: (err as Error)?.message,
        }),
        variant: "error",
      });
    }
  };
}

export function useChangeArchiveStatus(deckId: Id) {
  const client = useHttpClient();
  const setDecksFolder = useStore((state) => state.setDecksFolder);
  const removeDeckFromFolder = useStore((state) => state.removeDeckFromFolder);

  const isArchived = useStore((state) => selectIsDeckArchived(state, deckId));

  return {
    isArchived,
    toggleArchived: () => {
      if (isArchived) {
        void removeDeckFromFolder(client, deckId).catch(console.error);
      } else {
        void setDecksFolder(client, [deckId], ARCHIVE_FOLDER_ID).catch(
          console.error,
        );
      }
    },
  };
}
