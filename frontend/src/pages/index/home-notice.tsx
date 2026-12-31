import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useDismissBannerMutation } from "@/queries/mutations/app";
import { useStore } from "@/store";
import css from "./home-notice.module.css";
import { useSwitchHomeView } from "./use-switch-home-view";

const BANNER_ID = "home-hub";

export function HomeNotice() {
  const { t } = useTranslation();

  const authenticated = useStore(
    (state) => state.auth.status === "authenticated",
  );
  const dismissed = useStore((state) =>
    state.app.bannersDismissed?.includes(BANNER_ID),
  );

  const dismissBannerMutation = useDismissBannerMutation();
  const switchToClassicHomeView = useSwitchHomeView("classic");

  if (!authenticated || dismissed) return null;

  const onDismiss = () => dismissBannerMutation.mutateAsync(BANNER_ID);

  const onKeepClassic = async () => {
    await switchToClassicHomeView();
    await onDismiss();
  };

  return (
    <aside className={css["notice"]}>
      <strong>{t("home.notice.title")}</strong>
      <div className={css["actions"]}>
        <Button onClick={onKeepClassic} size="sm">
          {t("home.notice.keep_classic")}
        </Button>
        <Button onClick={onDismiss} size="sm" variant="bare">
          {t("home.notice.dismiss")}
        </Button>
      </div>
    </aside>
  );
}

export function HomePreviewNotice() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const switchToHubHomeView = useSwitchHomeView("hub");

  return (
    <aside className={css["notice"]}>
      <strong>{t("home.preview_notice.title")}</strong>
      <div className={css["actions"]}>
        <Button onClick={switchToHubHomeView} size="sm">
          {t("home.make_start_page")}
        </Button>
        <Button onClick={() => navigate("/")} size="sm" variant="bare">
          {t("home.preview_notice.back_to_classic")}
        </Button>
      </div>
    </aside>
  );
}
