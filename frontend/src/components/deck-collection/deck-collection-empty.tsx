import type { Card } from "@arkham-build/shared";
import { ChevronRightIcon, PlusIcon, UploadIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { CardIcon } from "@/components/card-icon";
import { CardThumbnail } from "@/components/card-thumbnail";
import { Button } from "@/components/ui/button";
import { useStore } from "@/store";
import { selectMetadata } from "@/store/selectors/shared";
import {
  deckCreateLink,
  displayAttribute,
  getCardColor,
} from "@/utils/card-utils";
import { cx } from "@/utils/cx";
import css from "./deck-collection-empty.module.css";
import {
  DeckCollectionImport,
  DeckJsonImportInput,
} from "./deck-collection-import";

const STARTER_INVESTIGATOR_CODES = [
  "12001",
  "12004",
  "12007",
  "12010",
  "12013",
];

type Props = {
  className?: string;
};

export function DeckCollectionEmpty(props: Props) {
  const { t } = useTranslation();

  const starters = useStarterInvestigators();
  const jsonImportId = useId();

  const authenticated = useStore(
    (state) => state.auth.status === "authenticated",
  );

  return (
    <section
      className={cx(css["empty"], props.className)}
      data-testid="collection-empty"
    >
      <h2 className={css["title"]}>{t("deck_collection.title")}</h2>
      <Link asChild to="/deck/create">
        <Button
          as="a"
          data-testid="collection-create-deck"
          full
          variant="primary"
        >
          <PlusIcon />
          {t("deck.actions.create")}
        </Button>
      </Link>

      {starters.length > 0 && (
        <>
          <p className={css["starters-title"]}>
            {t("deck_collection.empty.starters")}
          </p>
          <nav className={css["starters"]}>
            {starters.map((card) => (
              <StarterInvestigatorLink card={card} key={card.code} />
            ))}
          </nav>
        </>
      )}

      <DeckJsonImportInput id={jsonImportId} />
      <div className={css["secondary-actions"]}>
        <Button
          as="label"
          data-testid="collection-empty-import-json"
          htmlFor={jsonImportId}
          size="sm"
        >
          <UploadIcon />
          {t("deck_collection.import_json")}
        </Button>
        {!authenticated && <DeckCollectionImport showLabel />}
      </div>
    </section>
  );
}

function StarterInvestigatorLink(props: { card: Card }) {
  const { card } = props;

  return (
    <Link
      className={cx(css["starter"], getCardColor(card))}
      data-testid={`collection-empty-starter-${card.code}`}
      to={deckCreateLink(card)}
    >
      <CardThumbnail card={card} className={css["starter-thumbnail"]} />
      <CardIcon card={card} className={css["starter-icon"]} />
      <span className={css["starter-name"]}>
        {displayAttribute(card, "name")}
      </span>
      <ChevronRightIcon className={css["starter-chevron"]} />
    </Link>
  );
}

function useStarterInvestigators() {
  const metadata = useStore(selectMetadata);

  return STARTER_INVESTIGATOR_CODES.map((code) => metadata.cards[code]).filter(
    (card): card is Card => card != null,
  );
}
