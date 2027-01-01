import type { Faq } from "@arkham-build/shared";
import { FaqItem } from "@/components/card-faq/faq-item";
import { classifyFaq } from "../rules-faq.helpers";
import { FaqEntryCards } from "./faq-entry-cards";
import { FaqEntryPlaces } from "./faq-entry-places";
import css from "./faq-entry.module.css";

type Props = {
  cardsExpanded: boolean;
  faq: Faq;
  linkTooltipProps: React.HTMLAttributes<HTMLDivElement>;
  onExpandCards: () => void;
};

export function FaqEntry(props: Props) {
  const { cardsExpanded, faq, linkTooltipProps, onExpandCards } = props;

  const types = classifyFaq(faq);
  const hasCards = types.includes("cards");
  const hasPlaces = types.includes("scenarios");

  return (
    <FaqItem
      as="div"
      className={css["entry"]}
      faq={faq}
      textProps={linkTooltipProps}
    >
      {(hasCards || hasPlaces) && (
        <div className={css["related"]}>
          {hasCards && (
            <FaqEntryCards
              codes={faq.card_codes ?? []}
              expanded={cardsExpanded}
              onExpand={onExpandCards}
            />
          )}
          {hasPlaces && (
            <FaqEntryPlaces
              cycleCodes={faq.cycles ?? []}
              scenarioCodes={faq.scenario_codes ?? []}
            />
          )}
        </div>
      )}
    </FaqItem>
  );
}
