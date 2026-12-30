import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { PopularDecksList } from "@/components/arkhamdb-decklists/popular-decks";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePopularDecklistsSuspenseQuery } from "@/queries/decklists";
import { useStore } from "@/store";
import { selectMetadata } from "@/store/selectors/shared";
import { deckSearchQuery } from "@/store/services/requests/decklists-search";
import { cx } from "@/utils/cx";
import { createPackCodesEncoder, environments } from "@/utils/environments";
import css from "./home-deck-guides.module.css";

const CARD_POOLS = {
  legacy: undefined,
  chapter_2: environments.current(),
  digital: ["rcore", "dwlp", "cycle:investigator", "rtnotz", "rtdwl"],
};

type CardPool = keyof typeof CARD_POOLS;

export function HomeDeckGuides() {
  const { t } = useTranslation();
  const metadata = useStore(selectMetadata);

  const [cardPool, setCardPool] = useState<CardPool>("legacy");
  const deferredCardPool = useDeferredValue(cardPool);

  const packCodesEncoder = useMemo(
    () => createPackCodesEncoder(metadata),
    [metadata],
  );

  const params = {
    filters: {
      packCodes: packCodesEncoder.encode(CARD_POOLS[deferredCardPool]),
    },
  };

  const { data } = usePopularDecklistsSuspenseQuery(
    `home-${deferredCardPool}`,
    params,
  );

  return (
    <section
      aria-labelledby="home-deck-guides-title"
      className={css["section"]}
    >
      <header className={css["header"]}>
        <h2 className={css["title"]} id="home-deck-guides-title">
          {t("home.deck_guides.title")}
        </h2>
        <Link
          className={css["see-all"]}
          href={`~/decklists?${deckSearchQuery(params, 30).toString()}`}
        >
          {t("home.deck_guides.see_all")}
        </Link>
      </header>
      <Tabs
        onValueChange={(value) => setCardPool(value as CardPool)}
        value={cardPool}
      >
        <TabsList aria-label={t("home.deck_guides.card_pool")} size="sm">
          {Object.keys(CARD_POOLS).map((key) => (
            <TabsTrigger key={key} value={key}>
              {t(`home.deck_guides.card_pools.${key}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent
          className={cx(
            css["content"],
            cardPool !== deferredCardPool && css["stale"],
          )}
          value={cardPool}
        >
          <PopularDecksList collapsedHeight="21.5rem" decklists={data.data} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
