import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useSpotlightSuspenseQuery } from "@/queries/spotlight";
import { cx } from "@/utils/cx";
import css from "./home-spotlight.module.css";
import { HomeSpotlightItem } from "./home-spotlight-item";

export function HomeSpotlight() {
  const { t } = useTranslation();
  const { data: items } = useSpotlightSuspenseQuery("spotlight");

  const trackRef = useRef<HTMLUListElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  if (!items.length) return null;

  const scrollToIndex = (index: number) => {
    const track = trackRef.current;
    track?.scrollTo({ left: index * track.clientWidth, behavior: "smooth" });
  };

  const onScroll = (evt: React.UIEvent<HTMLUListElement>) => {
    const track = evt.currentTarget;
    if (!track.clientWidth) return;

    const index = Math.round(track.scrollLeft / track.clientWidth);
    setActiveIndex(Math.min(Math.max(index, 0), items.length - 1));
  };

  return (
    <section
      aria-labelledby="home-spotlight-title"
      aria-roledescription="carousel"
      className={css["section"]}
    >
      <header className={css["header"]}>
        <h2 className={css["title"]} id="home-spotlight-title">
          {t("home.spotlight.title")}
        </h2>
        {items.length > 1 && (
          <div className={css["controls"]}>
            <Button
              disabled={activeIndex === 0}
              iconOnly
              onClick={() => scrollToIndex(activeIndex - 1)}
              size="sm"
              tooltip={t("home.spotlight.previous")}
              variant="bare"
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              disabled={activeIndex === items.length - 1}
              iconOnly
              onClick={() => scrollToIndex(activeIndex + 1)}
              size="sm"
              tooltip={t("home.spotlight.next")}
              variant="bare"
            >
              <ChevronRightIcon />
            </Button>
          </div>
        )}
      </header>
      <ul className={css["track"]} onScroll={onScroll} ref={trackRef}>
        {items.map((item, index) => (
          <li
            aria-label={t("home.spotlight.position", {
              index: index + 1,
              count: items.length,
            })}
            aria-roledescription="slide"
            className={css["slide"]}
            key={item.id}
          >
            <HomeSpotlightItem item={item} />
          </li>
        ))}
      </ul>
      {items.length > 1 && (
        <div className={css["dots"]}>
          {items.map((item, index) => (
            <button
              aria-current={index === activeIndex}
              aria-label={t("home.spotlight.position", {
                index: index + 1,
                count: items.length,
              })}
              className={cx(css["dot"], index === activeIndex && css["active"])}
              key={item.id}
              onClick={() => scrollToIndex(index)}
              type="button"
            />
          ))}
        </div>
      )}
    </section>
  );
}
