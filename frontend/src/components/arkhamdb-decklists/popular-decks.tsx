import type { Card, DecklistSearchResult } from "@arkham-build/shared";
import { AlertCircleIcon, ExternalLinkIcon } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "wouter";
import { usePopularDecklistsQuery } from "@/queries/decklists";
import { useStore } from "@/store";
import { filterPlayerCards } from "@/store/lib/filtering";
import { selectLookupTables } from "@/store/selectors/shared";
import { deckSearchQuery } from "@/store/services/requests/decklists-search";
import { displayAttribute, getCanonicalCardCode } from "@/utils/card-utils";
import { getAccentColorsForFaction } from "@/utils/use-accent-color";
import { CardLink } from "../card-link";
import { Expander } from "../ui/expander";
import { Loader } from "../ui/loader";
import { Plane } from "../ui/plane";
import { ArkhamDBDecklistResult } from "./arkhamdb-decklist-result";
import css from "./popular-decks.module.css";

type Props = {
  scope: Card;
};

export function PopularDecks(props: Props) {
  const { scope } = props;
  const { t } = useTranslation();

  const lookupTables = useStore(selectLookupTables);

  const enabled =
    filterPlayerCards(scope) && !lookupTables.relations.bonded[scope.code];

  const scopeParams = {
    filters: {
      canonical_investigator_code:
        scope.type_code === "investigator"
          ? `${scope.code}-${scope.code}`
          : undefined,
      required:
        scope.type_code !== "investigator" ? [getCanonicalCardCode(scope)] : [],
    },
  };

  const { data, error, isPending } = usePopularDecklistsQuery(
    scope.code,
    scopeParams,
    enabled,
  );

  if (!enabled) return null;

  const title = (
    <Trans
      t={t}
      i18nKey={
        scope.type_code === "investigator"
          ? "popular_decks.title_investigator"
          : "popular_decks.title_card"
      }
      values={{ name: displayAttribute(scope, "name") }}
      components={{
        tooltip: <CardLink card={scope} />,
      }}
    />
  );

  return (
    <Plane
      as="article"
      className={css["container"]}
      style={getAccentColorsForFaction(scope)}
    >
      <header className={css["header"]}>
        <h3 className={css["title"]}>
          <i className="icon-elder_sign" />
          {title}
        </h3>
        <Link
          className={css["title-link"]}
          to={`~/decklists?${deckSearchQuery(scopeParams, 30).toString()}`}
          target="_blank"
        >
          <ExternalLinkIcon />
          {t("popular_decks.decklists_link")}
        </Link>
      </header>

      {isPending && (
        <div className={css["status"]}>
          <Loader show />
        </div>
      )}

      {error && (
        <output className={css["status"]}>
          <div className={css["status-inner"]}>
            <AlertCircleIcon className={css["status-icon"]} />
            <p>
              {t("popular_decks.error", {
                error: (error as Error).message,
              })}
            </p>
          </div>
        </output>
      )}

      {data && <PopularDecksList decklists={data.data} />}
    </Plane>
  );
}

type PopularDecksListProps = {
  collapsedHeight?: string;
  decklists: DecklistSearchResult[];
};

export function PopularDecksList(props: PopularDecksListProps) {
  const { collapsedHeight = "19.5rem", decklists } = props;
  const { t } = useTranslation();

  if (!decklists.length) {
    return (
      <output className={css["status"]}>
        <div className={css["status-inner"]}>
          <AlertCircleIcon className={css["status-icon"]} />
          <p>{t("popular_decks.no_results")}</p>
        </div>
      </output>
    );
  }

  return (
    <Expander collapsedHeight={collapsedHeight}>
      <ol className={css["decks"]}>
        {decklists.map((result) => (
          <li key={result.id}>
            <ArkhamDBDecklistResult result={result} />
          </li>
        ))}
      </ol>
    </Expander>
  );
}
