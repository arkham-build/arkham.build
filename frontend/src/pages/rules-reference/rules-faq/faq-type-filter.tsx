import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { FAQ_TYPES, type FaqType } from "../rules-faq.helpers";
import css from "./faq-filter.module.css";
import { FaqFilterLegend } from "./faq-filter-legend";

type Props = {
  counts: Record<FaqType, number>;
  onValueChange: (value: FaqType[]) => void;
  value: FaqType[];
};

export function FaqTypeFilter(props: Props) {
  const { counts, onValueChange, value } = props;
  const { t } = useTranslation();
  const id = useId();

  const onToggle = (type: FaqType, checked: boolean) => {
    onValueChange(
      FAQ_TYPES.filter((current) =>
        current === type ? checked : value.includes(current),
      ),
    );
  };

  return (
    <fieldset className={css["fieldset"]}>
      <FaqFilterLegend
        onClear={value.length ? () => onValueChange([]) : undefined}
        title={t("filters.type.title")}
      />
      <div className={css["rows"]}>
        {FAQ_TYPES.map((type) => (
          <div className={css["row"]} key={type}>
            <Checkbox
              checked={value.includes(type)}
              className={css["option"]}
              id={`${id}-${type}`}
              label={t(`rules.faq.types.${type}`)}
              onCheckedChange={(checked) => onToggle(type, checked)}
            />
            <label className={css["count"]} htmlFor={`${id}-${type}`}>
              {counts[type]}
            </label>
            <span aria-hidden="true" className={css["action"]} />
          </div>
        ))}
      </div>
    </fieldset>
  );
}
