/* oxlint-disable react/no-danger -- trusted content. */
import { ListIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import html from "@/assets/rules.html?raw";
import { parseCardTextHtml } from "@/utils/card-utils";
import { RulesDocument } from "./rules-document";

function RulesChapterOne() {
  const { t } = useTranslation();
  const [toc, rules] = html.split("<!-- BEGIN RULES -->");

  return (
    <RulesDocument
      panelIcon={<ListIcon />}
      panelLabel={t("rules.toc")}
      render={() => ({
        content: <RulesHtmlContent rules={rules} />,
        panel: (
          <div
            dangerouslySetInnerHTML={{
              __html: parseCardTextHtml(toc, { newLines: "skip" }),
            }}
          />
        ),
      })}
    />
  );
}

export default RulesChapterOne;

function RulesHtmlContent(props: { rules: string }) {
  const { rules } = props;

  return (
    <div
      dangerouslySetInnerHTML={{
        __html: parseCardTextHtml(rules, { newLines: "skip" }),
      }}
    />
  );
}
