import { lazy, Suspense, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Loader } from "@/components/ui/loader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTabUrlState } from "@/components/ui/tabs.hooks";
import { AppLayout } from "@/layouts/app-layout";
import { RulesChapterTwo } from "./rules-chapter-two";
import "./rules-reference.css";

const RulesChapterOne = lazy(() => import("./rules-chapter-one"));
const RulesFaq = lazy(() => import("./rules-faq"));

function RulesReference() {
  const { t } = useTranslation();
  const [activeTab, onTabChangeUrl] = useTabUrlState("chapter_2");

  const onTabChange = (value: string) => {
    onTabChangeUrl(value);
    window.scrollTo({ top: 0 });

    if (value !== activeTab && window.location.hash) {
      const url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState(window.history.state, "", url);
    }
  };

  useEffect(() => {
    if (window.location.hash.startsWith("#grimoire-")) {
      onTabChangeUrl("chapter_2");
    }
  }, [onTabChangeUrl]);

  return (
    <AppLayout flush title={t("rules.title")}>
      <Tabs value={activeTab} onValueChange={onTabChange}>
        <TabsList sticky>
          <TabsTrigger value="chapter_1" onTabChange={onTabChange}>
            {t("settings.collection.chapter", { number: 1 })}
          </TabsTrigger>
          <TabsTrigger value="chapter_2" onTabChange={onTabChange}>
            {t("settings.collection.chapter", { number: 2 })}
          </TabsTrigger>
          <TabsTrigger value="faq" onTabChange={onTabChange}>
            {t("card_view.faq.title")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="chapter_1">
          <Suspense fallback={<Loader delay={300} show />}>
            <RulesChapterOne />
          </Suspense>
        </TabsContent>
        <TabsContent value="chapter_2">
          <RulesChapterTwo />
        </TabsContent>
        <TabsContent value="faq">
          <Suspense fallback={<Loader delay={300} show />}>
            <RulesFaq />
          </Suspense>
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}

export default RulesReference;
