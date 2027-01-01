import { ChevronDownIcon } from "lucide-react";
import { useId, useState } from "react";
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
  const id = useId();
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
        {sources.map((source, i) => {
          const state = getSourceSelectionState(source.citations, value);
          const isExpanded = !!expanded[source.family];
          const label = formatFaqSourceFamily(source.family);
          const familyId = `${id}-${i}`;

          return (
            <li key={source.family}>
              <div className={css["row"]}>
                <Checkbox
                  checked={state === "checked"}
                  className={cx(css["option"], css["family"])}
                  id={familyId}
                  indeterminate={state === "mixed"}
                  label={label}
                  onCheckedChange={() =>
                    onValueChange(
                      toggleSourceCitations(source.citations, value),
                    )
                  }
                />
                <label className={css["count"]} htmlFor={familyId}>
                  {source.count}
                </label>
                <span className={css["action"]}>
                  {source.versions.length > 0 && (
                    <Button
                      aria-expanded={isExpanded}
                      aria-label={t(
                        isExpanded
                          ? "rules.collapse_section"
                          : "rules.expand_section",
                        { title: label },
                      )}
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
              {isExpanded && (
                <ul className={css["versions"]}>
                  {source.versions.map((version, j) => (
                    <li className={css["row"]} key={version.citation}>
                      <Checkbox
                        checked={value.includes(version.citation)}
                        className={css["option"]}
                        id={`${familyId}-${j}`}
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
                      <label
                        className={css["count"]}
                        htmlFor={`${familyId}-${j}`}
                      >
                        {version.count}
                      </label>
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
