import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cx } from "@/utils/cx";
import { type FaqSourceFamily, formatFaqSourceFamily } from "@/utils/faq";
import { formatMonth } from "@/utils/formatting";
import {
  type FaqSource,
  getSourceSelectionState,
  toggleSourceCitations,
} from "../rules-faq.helpers";
import css from "./faq-filter.module.css";
import { FaqFilterLegend } from "./faq-filter-legend";

type Props = {
  onValueChange: (value: string[]) => void;
  sources: FaqSource[];
  value: string[];
};

export function FaqSourceFilter(props: Props) {
  const { onValueChange, sources, value } = props;
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState<
    Partial<Record<FaqSourceFamily, boolean>>
  >({});

  return (
    <fieldset className={css["fieldset"]}>
      <FaqFilterLegend
        onClear={value.length ? () => onValueChange([]) : undefined}
        title={t("rules.faq.source")}
      />
      <ul className={css["rows"]}>
        {sources.map((source) => {
          const state = getSourceSelectionState(source.citations, value);
          const isExpanded = expanded[source.family] ?? source.family !== "faq";
          const label = formatFaqSourceFamily(source.family);

          return (
            <li key={source.family}>
              <div className={css["row"]}>
                <Checkbox
                  checked={state === "checked"}
                  className={cx(css["option"], css["family"])}
                  indeterminate={state === "mixed"}
                  label={label}
                  onCheckedChange={() =>
                    onValueChange(
                      toggleSourceCitations(source.citations, value),
                    )
                  }
                />
                <span className={css["count"]}>{source.count}</span>
                <span className={css["action"]}>
                  {source.versions.length > 0 && (
                    <Button
                      aria-expanded={isExpanded}
                      aria-label={label}
                      iconOnly
                      onClick={() =>
                        setExpanded({
                          ...expanded,
                          [source.family]: !isExpanded,
                        })
                      }
                      size="sm"
                      variant="bare"
                    >
                      <ChevronDownIcon
                        className={cx(
                          css["chevron"],
                          isExpanded && css["expanded"],
                        )}
                      />
                    </Button>
                  )}
                </span>
              </div>
              {isExpanded && source.versions.length > 0 && (
                <ul className={css["versions"]}>
                  {source.versions.map((version) => (
                    <li className={css["row"]} key={version.citation}>
                      <Checkbox
                        checked={value.includes(version.citation)}
                        className={css["option"]}
                        label={
                          <>
                            v{version.version}
                            {version.date && (
                              <span className={css["month"]}>
                                {formatMonth(version.date)}
                              </span>
                            )}
                          </>
                        }
                        onCheckedChange={() =>
                          onValueChange(
                            toggleSourceCitations([version.citation], value),
                          )
                        }
                      />
                      <span className={css["count"]}>{version.count}</span>
                      <span aria-hidden="true" className={css["action"]} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
