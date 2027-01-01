import { LoaderCircleIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCardLinkTooltip } from "@/components/card-tooltip/use-card-link-tooltip";
import { PlaneContainer } from "@/components/ui/plane-container";
import { useCardFaqQuery } from "@/queries/grimoire";
import css from "./card-faq.module.css";
import { FaqItem } from "./faq-item";

type Props = {
  className?: string;
  code: string;
  hideEmpty?: boolean;
};

export function CardFaq(props: Props) {
  const { className, code, hideEmpty } = props;
  const { t } = useTranslation();
  const faq = useCardFaqQuery(code);
  const { cardLinkTooltip, referenceProps } = useCardLinkTooltip();

  if (hideEmpty && (faq.isPending || faq.data?.length === 0)) {
    return null;
  }

  return (
    <PlaneContainer
      as="section"
      className={className}
      title={t("card_view.faq.title")}
    >
      {faq.isPending && (
        <output className={css["status"]}>
          <LoaderCircleIcon className="spin" />
        </output>
      )}

      {faq.error && (
        <output className={css["status"]}>{t("card_view.faq.error")}</output>
      )}

      {faq.data?.length === 0 && (
        <output className={css["status"]}>{t("card_view.faq.empty")}</output>
      )}

      {!!faq.data?.length && (
        <ul className={css["list"]} {...referenceProps}>
          {faq.data.map((item) => (
            <FaqItem faq={item} key={item.id} />
          ))}
        </ul>
      )}

      {cardLinkTooltip}
    </PlaneContainer>
  );
}
