import { LoaderCircleIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "@/store";
import { selectIsSyncingDecks } from "@/store/selectors/sync";
import { cx } from "@/utils/cx";
import css from "./deck-collection-sync-status.module.css";

type Props = {
  className?: string;
};

export function DeckCollectionSyncStatus(props: Props) {
  const { t } = useTranslation();
  const syncing = useStore(selectIsSyncingDecks);

  if (!syncing) return null;

  return (
    <output
      className={cx(css["sync-status"], props.className)}
      data-testid="deck-collection-sync-status"
    >
      <LoaderCircleIcon aria-hidden="true" className="spin" />
      {t("deck_collection.syncing")}
    </output>
  );
}
