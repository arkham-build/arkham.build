import { ALargeSmallIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Field, FieldLabel } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { FONT_SIZE_RANGE } from "@/utils/constants";
import css from "./font-size.module.css";
import type { SettingProps } from "./types";

export function FontSizeSetting(props: SettingProps) {
  const { settings, setSettings } = props;

  const { t } = useTranslation();

  const value = [settings.fontSize];

  const [liveValue, setLiveValue] = useState(value);

  const onValueChange = (values: number[]) => {
    setSettings({
      ...settings,
      fontSize: values[0],
    });
  };

  const onLiveValueChange = (values: number[]) => {
    setLiveValue(values);
  };

  const onLostPointerCapture = () => {
    if (liveValue[0] !== value[0] || liveValue[1] !== value[1]) {
      onValueChange?.(liveValue);
    }
  };

  return (
    <Field className={css["field"]} bordered>
      <FieldLabel htmlFor="font-size" id="font-size-label">
        <ALargeSmallIcon />
        {t("settings.display.font_size")}
      </FieldLabel>
      <div className={css["input"]}>
        <Slider
          aria-labelledby="font-size-label"
          id="font-size"
          onLostPointerCapture={onLostPointerCapture}
          onValueChange={onLiveValueChange}
          onValueCommit={onValueChange}
          min={FONT_SIZE_RANGE.min}
          max={FONT_SIZE_RANGE.max}
          step={5}
          value={liveValue}
        />
        <span>{liveValue}%</span>
      </div>
      <div className={css["preview"]} style={{ fontSize: `${liveValue[0]}%` }}>
        <h4>{t("settings.preview")}</h4>
        <p>{t("settings.display.font_size_preview")}</p>
      </div>
    </Field>
  );
}
