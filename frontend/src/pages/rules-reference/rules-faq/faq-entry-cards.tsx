import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ListCard } from "@/components/list-card/list-card";
import { Button } from "@/components/ui/button";
import { useStore } from "@/store";
import { selectMetadata } from "@/store/selectors/shared";
import css from "./faq-entry-cards.module.css";

const PREVIEW_COUNT = 4;

type Props = {
  codes: string[];
};

export function FaqEntryCards(props: Props) {
  const { codes } = props;
  const { t } = useTranslation();
  const metadata = useStore(selectMetadata);
  const [expanded, setExpanded] = useState(false);

  const shownCodes = expanded ? codes : codes.slice(0, PREVIEW_COUNT);

  return (
    <div className={css["container"]}>
      <ul className={css["cards"]}>
        {shownCodes.map((code) => (
          <ListCard
            as="li"
            card={metadata.cards[code]}
            key={code}
            omitBorders
            size="sm"
          />
        ))}
      </ul>
      {shownCodes.length < codes.length && (
        <Button onClick={() => setExpanded(true)} size="sm">
          {t("rules.faq.show_all_cards", { count: codes.length })}
        </Button>
      )}
    </div>
  );
}
