import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useDismissBannerMutation } from "@/queries/mutations/app";
import { useStore } from "@/store";
import css from "./home-notice.module.css";
import { useSaveClassicHomeView } from "./use-save-classic-home-view";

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
  const saveClassicHomeView = useSaveClassicHomeView();

  if (!authenticated || dismissed) return null;

  const onDismiss = () => dismissBannerMutation.mutateAsync(BANNER_ID);

  const onKeepClassic = async () => {
    await saveClassicHomeView();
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
