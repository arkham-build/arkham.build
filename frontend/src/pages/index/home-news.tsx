import { useTranslation } from "react-i18next";
import { useSpotlightSuspenseQuery } from "@/queries/spotlight";
import css from "./home-news.module.css";
import { HomeSpotlightItem } from "./home-spotlight-item";

export function HomeNews() {
  const { t } = useTranslation();
  const { data: items } = useSpotlightSuspenseQuery("news");

  if (!items.length) return null;

  return (
    <section aria-label={t("home.news.title")} className={css["news"]}>
      {items.map((item) => (
        <HomeSpotlightItem item={item} key={item.id} />
      ))}
    </section>
  );
}
