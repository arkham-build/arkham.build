import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import css from "./home-footer.module.css";
import { useSaveClassicHomeView } from "./use-save-classic-home-view";

export function HomeFooter() {
  const { t } = useTranslation();
  const saveClassicHomeView = useSaveClassicHomeView();

  return (
    <footer className={css["footer"]}>
      <nav aria-label={t("home.footer.links")} className={css["links"]}>
        <a
          href="https://github.com/arkham-build/arkham.build"
          rel="noreferrer"
          target="_blank"
        >
          {t("home.footer.github")}
        </a>
        <a
          href="https://www.patreon.com/c/arkhambuild"
          rel="noreferrer"
          target="_blank"
        >
          {t("home.footer.patreon")}
        </a>
        <Link href="~/about">{t("home.footer.about")}</Link>
      </nav>
      <Button
        className={css["classic"]}
        onClick={() => saveClassicHomeView()}
        size="none"
        variant="link"
      >
        {t("home.footer.classic_view")}
      </Button>
    </footer>
  );
}
