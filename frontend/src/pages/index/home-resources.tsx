import {
  BookOpenIcon,
  ChevronRightIcon,
  MapIcon,
  MessageCircleQuestionMarkIcon,
  TerminalIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { BUILDQL_DOCS_URL } from "@/utils/constants";
import css from "./home-resources.module.css";

export function HomeResources() {
  const { t } = useTranslation();

  return (
    <section
      aria-label={t("home.resources.title")}
      className={css["resources"]}
    >
      <Link className={css["resource"]} href="~/content">
        <ResourceContent
          icon={<MapIcon />}
          subtitle={t("home.resources.content_subtitle")}
          title={t("home.resources.content_title")}
        />
      </Link>
      <Link className={css["resource"]} href="~/rules">
        <ResourceContent
          icon={<BookOpenIcon />}
          subtitle={t("home.resources.rules_subtitle")}
          title={t("home.resources.rules_title")}
        />
      </Link>
      <Link className={css["resource"]} href="~/rules?tab=faq">
        <ResourceContent
          icon={<MessageCircleQuestionMarkIcon />}
          subtitle={t("home.resources.faq_subtitle")}
          title={t("home.resources.faq_title")}
        />
      </Link>
      <a
        className={css["resource"]}
        href={BUILDQL_DOCS_URL}
        rel="noreferrer"
        target="_blank"
      >
        <ResourceContent
          icon={<TerminalIcon />}
          subtitle={t("home.resources.buildql_subtitle")}
          title={t("home.resources.buildql_title")}
        />
      </a>
    </section>
  );
}

function ResourceContent(props: {
  icon: React.ReactNode;
  subtitle: string;
  title: string;
}) {
  const { icon, subtitle, title } = props;

  return (
    <>
      <span className={css["icon"]}>{icon}</span>
      <span className={css["text"]}>
        <strong className={css["title"]}>{title}</strong>
        <span className={css["subtitle"]}>{subtitle}</span>
      </span>
      <ChevronRightIcon className={css["chevron"]} />
    </>
  );
}
