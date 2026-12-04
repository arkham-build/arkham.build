import { InfoIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "@/store";
import {
  type DeckValidationResult,
  isCardNotInLimitedPoolError,
  isDeckOptionsError,
  isDeckRequirementsNotMetError,
  isForbiddenCardError,
  isInvalidCardCountError,
  isInvalidInvestigatorError,
  isTooFewCardsError,
  isTooManyCardsError,
} from "@/store/lib/deck-validation";
import { selectMetadata } from "@/store/selectors/shared";
import { displayAttribute } from "@/utils/card-utils";
import { formatDeckOptionString } from "@/utils/formatting";
import { Collapsible, CollapsibleContent } from "../ui/collapsible";
import { LimitCounter } from "../ui/limit-counter";
import { Scroller } from "../ui/scroller";
import css from "./decklist-validation.module.css";

function renderDeckOptionCount(count: string) {
  const match = count.match(/^\((\d+)\s*\/\s*(\d+)\)$/);
  if (!match) return count;
  return <LimitCounter limit={Number(match[2])} value={Number(match[1])} />;
}

type Props = {
  defaultOpen?: boolean;
  validation: DeckValidationResult;
};

export function DecklistValidation(props: Props) {
  const { defaultOpen, validation } = props;

  const { t } = useTranslation();
  const cards = useStore((state) => selectMetadata(state).cards);

  if (validation.valid) return null;

  return (
    <Collapsible
      className={css["decklist-validation"]}
      data-testid="decklist-validation"
      defaultOpen={defaultOpen}
      title={
        <div className={css["decklist-validation-header"]}>
          <InfoIcon />
          <p className={css["decklist-validation-text"]}>
            {t("deck.validation.invalid")}
          </p>
        </div>
      }
    >
      <CollapsibleContent>
        <Scroller className={css["scroller"]}>
          <ul className={css["decklist-validation-results"]}>
            {validation.errors.map((error, i) => (
              // oxlint-disable-next-line react/no-array-index-key -- no unique key available.
              <li key={i}>
                {isTooManyCardsError(error) && (
                  <>
                    {t("deck.validation.too_many_cards", {
                      deck: t(`common.decks.${error.details.target}`),
                    })}{" "}
                    <LimitCounter
                      limit={error.details.countRequired}
                      value={error.details.count}
                    />
                  </>
                )}
                {isTooFewCardsError(error) && (
                  <>
                    {t("deck.validation.too_few_cards", {
                      deck: t(`common.decks.${error.details.target}`),
                    })}{" "}
                    <LimitCounter
                      limit={error.details.countRequired}
                      value={error.details.count}
                    />
                  </>
                )}
                {isInvalidInvestigatorError(error) &&
                  t("deck.validation.invalid_investigator")}
                {isDeckOptionsError(error) && (
                  <>
                    {formatDeckOptionString(error.details.error)}{" "}
                    {renderDeckOptionCount(error.details.count)}
                  </>
                )}
                {isInvalidCardCountError(error) && (
                  <>
                    {t("deck.validation.invalid_card_count")}
                    <ol className={css["decklist-validation-result-cards"]}>
                      {error.details.map((detail) => (
                        <li key={detail.code}>
                          {displayAttribute(cards[detail.code], "name")}{" "}
                          <LimitCounter
                            limit={detail.limit}
                            value={detail.quantity}
                          />
                        </li>
                      ))}
                    </ol>
                  </>
                )}
                {isForbiddenCardError(error) && (
                  <>
                    {t("deck.validation.forbidden_cards")}
                    <ol className={css["decklist-validation-result-cards"]}>
                      {error.details.map((detail) => (
                        <li key={detail.code}>
                          {displayAttribute(cards[detail.code], "name")}
                        </li>
                      ))}
                    </ol>
                  </>
                )}
                {isCardNotInLimitedPoolError(error) && (
                  <>
                    {t("deck.validation.card_not_in_limited_pool")}
                    <ol className={css["decklist-validation-result-cards"]}>
                      {error.details.map((detail) => (
                        <li key={detail.code}>
                          {displayAttribute(cards[detail.code], "name")}
                          {detail.xp != null && ` (${detail.xp})`}
                        </li>
                      ))}
                    </ol>
                  </>
                )}
                {isDeckRequirementsNotMetError(error) && (
                  <>
                    {t("deck.validation.investigator_requirements")}
                    <ol className={css["decklist-validation-result-cards"]}>
                      {error.details.map((detail) => (
                        <li key={detail.code}>
                          {displayAttribute(cards[detail.code], "name")}{" "}
                          <LimitCounter
                            limit={detail.required}
                            value={detail.quantity}
                          />
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </li>
            ))}
          </ul>
        </Scroller>
      </CollapsibleContent>
    </Collapsible>
  );
}
