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
import { preventLeftClick } from "@/utils/prevent-links";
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

const VIRTUOSO_COMPONENTS = { Item: FaqListItem, List: FaqList };

function RulesFaq() {
  const { t } = useTranslation();
  const grimoire = useGrimoireQuery();
  const metadata = useStore(selectMetadata);
  const openCardModal = useStore((state) => state.openCardModal);
  const { cardLinkTooltip, referenceProps } = useCardLinkTooltip();

  const [types, setTypes] = useState<FaqType[]>([]);
  const [sources, setSources] = useState<string[]>([]);

  const faqs = sortFaqNewestFirst(grimoire.data?.faq ?? []);
  const searchTextById = buildFaqSearchTextById(faqs, metadata);
  const sourceTree = buildFaqSourceTree(
    faqs,
    grimoire.data?.rules_versions ?? [],
  );
  const typeCounts = countByType(faqs);

  const onTextClick = (evt: React.MouseEvent) => {
    if (!(evt.target instanceof Element)) return;

    const anchor = evt.target.closest("a");
    if (!anchor || anchor.origin !== window.location.origin) return;

    const code = /\/card\/([^/]+)$/.exec(anchor.pathname)?.[1];

    if (code && preventLeftClick(evt)) {
      openCardModal(decodeURIComponent(code));
    }
  };

  const textProps = { ...referenceProps, onClick: onTextClick };

  const hasFilters = types.length > 0 || sources.length > 0;

  const onTypesChange = (value: FaqType[]) => {
    setTypes(value);
    window.scrollTo({ top: 0 });
  };

  const onSourcesChange = (value: string[]) => {
    setSources(value);
    window.scrollTo({ top: 0 });
  };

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
                    {t("rules.grimoire.loading")}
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

                {!!entries.length && (
                  <Virtuoso
                    components={VIRTUOSO_COMPONENTS}
                    computeItemKey={(_, faq) => faq.id}
                    data={entries}
                    increaseViewportBy={400}
                    itemContent={(_, faq) => (
                      <FaqEntry faq={faq} textProps={textProps} />
                    )}
                    useWindowScroll
                  />
                )}

                {cardLinkTooltip}
              </div>
            ),
            panel: (
              <div className={css["filters"]}>
                <FaqTypeFilter
                  counts={typeCounts}
                  onValueChange={onTypesChange}
                  value={types}
                />
                <FaqSourceFilter
                  onValueChange={onSourcesChange}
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
