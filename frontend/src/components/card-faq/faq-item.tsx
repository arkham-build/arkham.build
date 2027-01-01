import type { Faq } from "@arkham-build/shared";
import { Tag } from "@/components/ui/tag";
import { cx } from "@/utils/cx";
import { getFaqHtml } from "@/utils/grimoire-markdown";
import css from "./faq-item.module.css";

type Props = {
  as?: "li" | "div";
  children?: React.ReactNode;
  className?: string;
  faq: Faq;
};

export function FaqItem(props: Props) {
  const { as: Element = "li", children, className, faq } = props;

  return (
    <Element className={cx(css["item"], className)}>
      <div
        className={css["question"]}
        // oxlint-disable-next-line react/no-danger -- HTML is from trusted source.
        dangerouslySetInnerHTML={{ __html: getFaqHtml(faq.question, true) }}
      />
      <div
        className={css["ruling"]}
        // oxlint-disable-next-line react/no-danger -- HTML is from trusted source.
        dangerouslySetInnerHTML={{ __html: getFaqHtml(faq.ruling) }}
      />
      <p className={css["meta"]}>
        <Tag className={css["citation"]} size="sm">
          {faq.citation}
        </Tag>
        {faq.date && (
          <Tag className={css["citation"]} size="sm">
            {faq.date}
          </Tag>
        )}
      </p>
      {children}
    </Element>
  );
}
