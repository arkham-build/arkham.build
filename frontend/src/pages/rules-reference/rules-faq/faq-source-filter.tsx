import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cx } from "@/utils/cx";
import { formatDate } from "@/utils/formatting";
import {
  type FaqSource,
  type FaqSourceFamily,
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

  const familyLabel = (family: FaqSourceFamily) =>
    t(`rules.faq.sources.${family}`);

  return (
    <fieldset className={css["fieldset"]}>
      <FaqFilterLegend
        onClear={value.length ? () => onValueChange([]) : undefined}
        title={t("rules.faq.source")}
      />
      <ul className={css["tree"]}>
        {sources.map((source) => {
          const state = getSourceSelectionState(source.citations, value);
          const isExpanded = expanded[source.family] ?? source.family !== "faq";

          return (
            <li key={source.family}>
              <div className={css["row"]}>
                <Checkbox
                  checked={state === "checked"}
                  indeterminate={state === "mixed"}
                  label={
                    <>
                      {familyLabel(source.family)}
                      <span className={css["count"]}>{source.count}</span>
                    </>
                  }
                  onCheckedChange={() =>
                    onValueChange(
                      toggleSourceCitations(source.citations, value),
                    )
                  }
                />
                {source.versions.length > 0 && (
                  <Button
                    aria-expanded={isExpanded}
                    aria-label={familyLabel(source.family)}
                    iconOnly
                    onClick={() =>
                      setExpanded({ ...expanded, [source.family]: !isExpanded })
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
              </div>
              {isExpanded && source.versions.length > 0 && (
                <ul className={css["versions"]}>
                  {source.versions.map((version) => (
                    <li key={version.citation}>
                      <Checkbox
                        checked={value.includes(version.citation)}
                        label={
                          <>
                            v{version.version}
                            {version.date && (
                              <span className={css["date"]}>
                                {formatDate(version.date)}
                              </span>
                            )}
                            <span className={css["count"]}>
                              {version.count}
                            </span>
                          </>
                        }
                        onCheckedChange={() =>
                          onValueChange(
                            toggleSourceCitations([version.citation], value),
                          )
                        }
                      />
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
