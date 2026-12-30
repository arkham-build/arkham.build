import type { Settings } from "@arkham-build/shared";
import { useTranslation } from "react-i18next";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import type { SettingProps } from "./types";

export function HomeViewSetting(props: SettingProps) {
  const { settings, setSettings } = props;
  const { t } = useTranslation();

  const onChange = (evt: React.ChangeEvent<HTMLSelectElement>) => {
    const homeView = evt.target.value as Settings["homeView"];
    setSettings((settings) => ({ ...settings, homeView }));
  };

  const id = "settings-home-view";

  return (
    <Field
      bordered
      helpText={t(`settings.general.home_view_${settings.homeView}_help`)}
    >
      <FieldLabel htmlFor={id}>{t("settings.general.home_view")}</FieldLabel>
      <Select
        data-testid="settings-home-view"
        id={id}
        onChange={onChange}
        options={[
          { value: "hub", label: t("settings.general.home_view_hub") },
          { value: "classic", label: t("settings.general.home_view_classic") },
        ]}
        required
        value={settings.homeView}
      />
    </Field>
  );
}
