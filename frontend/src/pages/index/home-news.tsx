import { useTranslation } from "react-i18next";
import { useSpotlightSuspenseQuery } from "@/queries/spotlight";
import css from "./home-news.module.css";
import { HomeSpotlightItem } from "./home-spotlight-item";

export function HomeNews() {
  const { t } = useTranslation();
  const { data: items } = useSpotlightSuspenseQuery("news");

  const [latest] = items.toSorted(
    (a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at),
  );

  if (!latest) return null;

  return (
    <section aria-label={t("home.news.title")} className={css["news"]}>
      <HomeSpotlightItem item={latest} />
    </section>
  );
}
