import { Suspense } from "react";
import { ErrorBoundary } from "@/components/error-boundary";
import { CardTypeToggle } from "@/components/filters/card-type-filter";
import { Footer } from "@/components/footer";
import type { CardTypeFilter } from "@/store/slices/lists.types";
import css from "./home-hub.module.css";
import { HomeDeckGuides } from "./home-deck-guides";
import { HomeFanMadeContent } from "./home-fan-made-content";
import { HomeFooter } from "./home-footer";
import { HomeNews } from "./home-news";
import { HomeNotice, HomePreviewNotice } from "./home-notice";
import { HomeResources } from "./home-resources";
import { HomeSpotlight } from "./home-spotlight";

type Props = {
  classic: boolean;
  onBrowse: (cardType: CardTypeFilter) => void;
};

export function HomeHub(props: Props) {
  const { classic, onBrowse } = props;
  return (
    <div className={css["hub"]}>
      <CardTypeToggle
        className={css["card-type"]}
        full={false}
        longLabels
        onValueChange={onBrowse}
        value=""
      />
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
