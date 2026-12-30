import type { SpotlightItem } from "@arkham-build/shared";
import { Link } from "wouter";
import { cx } from "@/utils/cx";
import css from "./home-spotlight-item.module.css";

export function HomeSpotlightItem(props: { item: SpotlightItem }) {
  const { item } = props;

  return (
    <article className={cx(css["item"], css[item.image_layout])}>
      {item.image_url && (
        <img
          alt={item.image_alt ?? ""}
          className={css["image"]}
          loading="lazy"
          src={item.image_url}
        />
      )}
      <div className={css["content"]}>
        <header>
          <h3 className={css["title"]}>{item.title}</h3>
          {item.subtitle && (
            <span className={css["subtitle"]}>{item.subtitle}</span>
          )}
        </header>
        <p className={css["description"]}>{item.description}</p>
        {item.link_url.startsWith("/") ? (
          <Link className={css["link"]} href={`~${item.link_url}`}>
            {item.link_label}
          </Link>
        ) : (
          <a
            className={css["link"]}
            href={item.link_url}
            rel="noreferrer"
            target="_blank"
          >
            {item.link_label}
          </a>
        )}
      </div>
    </article>
  );
}
