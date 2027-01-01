import { RotateCcwIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import css from "./faq-filter.module.css";

type Props = {
  onClear?: () => void;
  title: string;
};

export function FaqFilterLegend(props: Props) {
  const { onClear, title } = props;
  const { t } = useTranslation();

  return (
    <legend className={css["legend"]}>
      {title}
      {onClear && (
        <Button onClick={onClear} size="sm" variant="bare">
          <RotateCcwIcon /> {t("common.reset")}
        </Button>
      )}
    </legend>
  );
}
