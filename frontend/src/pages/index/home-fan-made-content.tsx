import type { FanMadeProjectInfo } from "@arkham-build/shared";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { useFanMadeProjectsSuspenseQuery } from "@/queries/fan-made";
import { formatRecentDate } from "@/utils/formatting";
import css from "./home-fan-made-content.module.css";

const PROJECT_COUNT = 4;

export function HomeFanMadeContent() {
  const { t } = useTranslation();
  const { data } = useFanMadeProjectsSuspenseQuery();

  if (!data.length) return null;

  const projects = data
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, PROJECT_COUNT);

  return (
    <section aria-labelledby="home-fan-made-title" className={css["section"]}>
      <header className={css["header"]}>
        <h2 className={css["title"]} id="home-fan-made-title">
          {t("home.fan_made_content.title")}
        </h2>
        <Link className={css["see-all"]} href="~/settings?tab=fan-made-content">
          {t("home.fan_made_content.see_all")}
        </Link>
      </header>
      <div className={css["list"]}>
        {projects.map((project) => (
          <ProjectRow key={project.id} project={project} />
        ))}
      </div>
    </section>
  );
}

function ProjectRow(props: { project: FanMadeProjectInfo }) {
  const { meta } = props.project;
  const { t } = useTranslation();

  const type = meta.types?.[0];
  const details = [
    type ? t(`fan_made_content.types.${type}`) : undefined,
    formatRecentDate(props.project.created_at),
  ].filter(Boolean);

  return (
    <a
      className={css["row"]}
      href={`/fan-made-content/preview/${meta.code}`}
      rel="noreferrer"
      target="_blank"
    >
      {meta.banner_url && (
        <img
          alt=""
          className={css["thumbnail"]}
          loading="lazy"
          src={meta.banner_url}
        />
      )}
      <span className={css["text"]}>
        <strong className={css["name"]}>{meta.name}</strong>
        <span className={css["author"]}>{meta.author}</span>
        <span className={css["details"]}>{details.join(", ")}</span>
      </span>
    </a>
  );
}
