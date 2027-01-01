import type { Faq } from "@arkham-build/shared";
import { Tag } from "@/components/ui/tag";
import { useStore } from "@/store";
import { cx } from "@/utils/cx";
import { formatFaqCitation, getFaqEntryDate } from "@/utils/faq";
import { formatDate } from "@/utils/formatting";
import { getFaqHtml } from "@/utils/grimoire-markdown";
import css from "./faq-item.module.css";

type Props = {
  as?: "li" | "div";
  children?: React.ReactNode;
  className?: string;
  faq: Faq;
  textProps?: React.HTMLAttributes<HTMLDivElement>;
};

export function FaqItem(props: Props) {
  const { as: Element = "li", children, className, faq, textProps } = props;

  const rulesVersions = useStore((state) => state.metadata.rulesVersions);
  const date = getFaqEntryDate(faq, rulesVersions);

  return (
    <Element className={cx(css["item"], className)}>
      <header className={css["header"]}>
        {date && (
          <time className={css["date"]} dateTime={date}>
            {formatDate(date)}
          </time>
        )}
        <Tag className={css["source"]} size="sm">
          {formatFaqCitation(faq.citation)}
        </Tag>
      </header>
      <div {...textProps} className={css["text"]}>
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
      </div>
      {children}
    </Element>
  );
}
