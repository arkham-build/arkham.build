import { ChevronRightIcon, PlusIcon } from "lucide-react";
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
import { DeckCollectionActionsMenu } from "./deck-collection-actions-menu";

const STARTER_INVESTIGATOR_CODES = [
  "12001",
  "12004",
  "12007",
  "12010",
  "12013",
];

type Props = {
  className?: string;
  hideTitle?: boolean;
};

export function DeckCollectionEmpty(props: Props) {
  const { t } = useTranslation();
  const startersTitleId = useId();

  const metadata = useStore(selectMetadata);

  return (
    <section
      className={cx(css["empty"], props.className)}
      data-testid="collection-empty"
    >
      <header className={css["header"]}>
        {!props.hideTitle && (
          <h2 className={css["title"]}>{t("deck_collection.title")}</h2>
        )}
        <div className={css["actions"]}>
          <DeckCollectionActionsMenu />
        </div>
      </header>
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

      <p className={css["starters-title"]} id={startersTitleId}>
        {t("deck_collection.empty.starters")}
      </p>
      <nav aria-labelledby={startersTitleId} className={css["starters"]}>
        {STARTER_INVESTIGATOR_CODES.map((code) => {
          const card = metadata.cards[code];

          return (
            <Link
              className={cx(css["starter"], getCardColor(card))}
              data-testid={`collection-empty-starter-${code}`}
              key={code}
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
        })}
      </nav>
    </section>
  );
}
