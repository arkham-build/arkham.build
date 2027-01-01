import type { Faq } from "@arkham-build/shared";
import { FilterIcon, LoaderCircleIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type ContextProp,
  type ItemProps,
  type ListProps,
  Virtuoso,
} from "react-virtuoso";
import { CardModalProvider } from "@/components/card-modal/card-modal-provider";
import { useCardLinkTooltip } from "@/components/card-tooltip/use-card-link-tooltip";
import { useGrimoireQuery } from "@/queries/grimoire";
import { useStore } from "@/store";
import { selectMetadata } from "@/store/selectors/shared";
import { RulesDocument } from "./rules-document";
import { FaqEntry } from "./rules-faq/faq-entry";
import { FaqSourceFilter } from "./rules-faq/faq-source-filter";
import { FaqTypeFilter } from "./rules-faq/faq-type-filter";
import {
  buildFaqSearchTextById,
  buildFaqSourceTree,
  countByType,
  type FaqType,
  filterFaq,
  sortFaqNewestFirst,
} from "./rules-faq.helpers";
import css from "./rules-faq.module.css";

function RulesFaq() {
  const { t } = useTranslation();
  const grimoire = useGrimoireQuery();
  const metadata = useStore(selectMetadata);
  const { cardLinkTooltip, referenceProps } = useCardLinkTooltip();

  const [types, setTypes] = useState<FaqType[]>([]);
  const [sources, setSources] = useState<string[]>([]);

  const faqs = sortFaqNewestFirst(
    grimoire.data?.faq ?? [],
    metadata.rulesVersions,
  );
  const searchTextById = buildFaqSearchTextById(faqs, metadata);
  const sourceTree = buildFaqSourceTree(faqs, metadata.rulesVersions);
  const typeCounts = countByType(faqs);

  const hasFilters = types.length > 0 || sources.length > 0;

  return (
    <CardModalProvider>
      <RulesDocument
        panelActive={hasFilters}
        panelIcon={<FilterIcon />}
        panelLabel={t("filters.title")}
        searchPlaceholder={t("rules.faq.search_placeholder")}
        render={(search) => {
          const entries = filterFaq(faqs, searchTextById, {
            query: search,
            sources,
            types,
          });

          return {
            status: grimoire.data && (
              <>
                <output>
                  {t("rules.faq.summary", { count: entries.length })}
                </output>
                <span>{t("rules.faq.newest_first")}</span>
              </>
            ),
            content: (
              <div className={css["faq"]}>
                <h1 className="sr-only">{t("card_view.faq.title")}</h1>

                {grimoire.isPending && (
                  <output className={css["status"]}>
                    <LoaderCircleIcon className="spin" />
                  </output>
                )}

                {grimoire.error && (
                  <output className={css["status"]}>
                    {t("card_view.faq.error")}
                  </output>
                )}

                {grimoire.data && !entries.length && (
                  <p className={css["status"]}>{t("card_view.faq.empty")}</p>
                )}

                <Virtuoso
                  components={{ Item: FaqListItem, List: FaqList }}
                  computeItemKey={(_, faq) => faq.id}
                  data={entries}
                  increaseViewportBy={400}
                  itemContent={(_, faq) => (
                    <FaqEntry faq={faq} linkTooltipProps={referenceProps} />
                  )}
                  useWindowScroll
                />

                {cardLinkTooltip}
              </div>
            ),
            panel: (
              <div className={css["filters"]}>
                <FaqTypeFilter
                  counts={typeCounts}
                  onValueChange={setTypes}
                  value={types}
                />
                <FaqSourceFilter
                  onValueChange={setSources}
                  sources={sourceTree}
                  value={sources}
                />
              </div>
            ),
          };
        }}
      />
    </CardModalProvider>
  );
}

export default RulesFaq;

function FaqList(props: ListProps & ContextProp<unknown>) {
  const { children, ref, style, "data-testid": testId } = props;

  return (
    <ul
      className={css["list"]}
      data-testid={testId}
      ref={ref as React.Ref<HTMLUListElement>}
      style={style}
    >
      {children}
    </ul>
  );
}

function FaqListItem(props: ItemProps<Faq> & ContextProp<unknown>) {
  const { children, style, item: _item, context: _context, ...rest } = props;

  return (
    <li {...rest} className={css["item"]} style={style}>
      {children}
    </li>
  );
}
