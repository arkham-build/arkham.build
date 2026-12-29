import { FACTION_ORDER } from "@arkham-build/shared";
import { useTranslation } from "react-i18next";
import { FactionToggle } from "@/components/faction-toggle";
import { Button } from "@/components/ui/button";
import { useStore } from "@/store";
import { selectActiveList } from "@/store/selectors/shared";
import css from "./home-hub.module.css";
import { HomeResources } from "./home-resources";

const CLASS_OPTIONS = FACTION_ORDER.slice(0, 5).map((code) => ({ code }));

type Props = {
  onBrowse: () => void;
};

export function HomeHub(props: Props) {
  const { onBrowse } = props;
  const { t } = useTranslation();

  const factionFilterId = useStore(
    (state) => selectActiveList(state)?.filters.indexOf("faction") ?? -1,
  );
  const setFilterValue = useStore((state) => state.setFilterValue);

  const onPickClass = (value: string[]) => {
    if (factionFilterId >= 0) setFilterValue(factionFilterId, value);
    onBrowse();
  };

  return (
    <div className={css["hub"]}>
      <div className={css["actions"]}>
        <FactionToggle
          className={css["classes"]}
          full={false}
          options={CLASS_OPTIONS}
          value={[]}
          onValueChange={onPickClass}
        />
        <Button onClick={onBrowse} size="sm">
          {t("home.browse_all")}
        </Button>
      </div>
      <div className={css["columns"]}>
        <div className={css["main-column"]} />
        <div className={css["side-column"]}>
          <HomeResources />
        </div>
      </div>
    </div>
  );
}
