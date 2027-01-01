import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FilterContainer } from "@/components/filters/primitives/filter-container";
import { Checkbox } from "@/components/ui/checkbox";
import { CheckboxGroup } from "@/components/ui/checkboxgroup";
import { FAQ_TYPES, type FaqType } from "../rules-faq.helpers";
import css from "./faq-type-filter.module.css";

type Props = {
  counts: Record<FaqType, number>;
  onValueChange: (value: FaqType[]) => void;
  value: FaqType[];
};

export function FaqTypeFilter(props: Props) {
  const { counts, onValueChange, value } = props;
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);

  const onToggle = (type: FaqType, checked: boolean) => {
    onValueChange(
      FAQ_TYPES.filter((current) =>
        current === type ? checked : value.includes(current),
      ),
    );
  };

  return (
    <FilterContainer
      changes={value.map((type) => t(`rules.faq.types.${type}`)).join(", ")}
      onOpenChange={setOpen}
      onReset={() => onValueChange([])}
      open={open}
      title={t("filters.type.title")}
    >
      <CheckboxGroup>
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
    </FilterContainer>
  );
}
