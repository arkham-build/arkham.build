import { FACTION_ORDER } from "@arkham-build/shared";
import { Suspense } from "react";
import { useTranslation } from "react-i18next";
import { ErrorBoundary } from "@/components/error-boundary";
import { Footer } from "@/components/footer";
import { FactionToggle } from "@/components/faction-toggle";
import { Button } from "@/components/ui/button";
import { HotkeyTooltip } from "@/components/ui/hotkey";
import { useStore } from "@/store";
import { selectActiveList } from "@/store/selectors/shared";
import { BROWSE_HOTKEY } from "@/utils/constants";
import css from "./home-hub.module.css";
import { HomeDeckGuides } from "./home-deck-guides";
import { HomeFanMadeContent } from "./home-fan-made-content";
import { HomeFooter } from "./home-footer";
import { HomeNews } from "./home-news";
import { HomeNotice, HomePreviewNotice } from "./home-notice";
import { HomeResources } from "./home-resources";
import { HomeSpotlight } from "./home-spotlight";

const CLASS_OPTIONS = FACTION_ORDER.slice(0, 6).map((code) => ({ code }));

type Props = {
  classic: boolean;
  onBrowse: () => void;
};

export function HomeHub(props: Props) {
  const { classic, onBrowse } = props;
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
        <HotkeyTooltip
          keybind={BROWSE_HOTKEY}
          description={t("home.browse_all")}
        >
          <Button onClick={onBrowse} size="sm">
            {t("home.browse_all")}
          </Button>
        </HotkeyTooltip>
      </div>
      {classic ? <HomePreviewNotice /> : <HomeNotice />}
      <div className={css["columns"]}>
        <div className={css["main-column"]}>
          <Suspense fallback={<ColumnPlaceholder />}>
            <ErrorBoundary fallback={null}>
              <HomeNews />
            </ErrorBoundary>
            <ErrorBoundary fallback={null}>
              <HomeDeckGuides />
            </ErrorBoundary>
          </Suspense>
        </div>
        <div className={css["side-column"]}>
          <HomeResources />
          <Suspense fallback={<ColumnPlaceholder />}>
            <ErrorBoundary fallback={null}>
              <HomeSpotlight />
            </ErrorBoundary>
            <ErrorBoundary fallback={null}>
              <HomeFanMadeContent />
            </ErrorBoundary>
          </Suspense>
        </div>
      </div>
      <HomeFooter classic={classic} />
      <Footer />
    </div>
  );
}

function ColumnPlaceholder() {
  return (
    <div aria-hidden="true" className={css["placeholder"]}>
      <div />
      <div />
      <div />
      <div />
    </div>
  );
}
