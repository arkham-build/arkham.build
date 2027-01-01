import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckboxGroup } from "@/components/ui/checkboxgroup";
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

  const onToggle = (type: FaqType, checked: boolean) => {
    onValueChange(
      FAQ_TYPES.filter((current) =>
        current === type ? checked : value.includes(current),
      ),
    );
  };

  return (
    <CheckboxGroup>
      <FaqFilterLegend
        onClear={value.length ? () => onValueChange([]) : undefined}
        title={t("filters.type.title")}
      />
      {FAQ_TYPES.map((type) => (
        <Checkbox
          checked={value.includes(type)}
          key={type}
          label={
            <>
              {t(`rules.faq.types.${type}`)}
              <span className={css["count"]}>{counts[type]}</span>
            </>
          }
          onCheckedChange={(checked) => onToggle(type, checked)}
        />
      ))}
    </CheckboxGroup>
  );
}
