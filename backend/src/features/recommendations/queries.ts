import assert from "node:assert";
import type { RecommendationsRequest } from "@arkham-build/shared";
import { expressionBuilder, sql } from "kysely";
import type { Database } from "../../db/db.ts";
import type { DB } from "../../db/schema.types.ts";
import {
  canonicalInvestigatorCodeCond,
  deckFilterConds,
  inDateRangeConds,
  requiredSlotsCond,
} from "../../lib/decklist-query-helpers.ts";

export async function getRecommendationsByAbsolutePercentage(
  db: Database,
  req: RecommendationsRequest,
) {
  const {
    analyze_side_decks,
    canonical_investigator_code,
    date_range,
    required_cards,
  } = req;

  const inclusions = await db
    .with("investigator_decks", (db) => {
      const eb = expressionBuilder<DB, "arkhamdb_decklist">();

      const conditions = [
        ...deckFilterConds(eb.ref("is_duplicate"), eb.ref("is_searchable")),
        eb("like_count", ">", 0),
        canonicalInvestigatorCodeCond(
          eb.ref("arkhamdb_decklist.canonical_investigator_code"),
          canonical_investigator_code,
        ),
      ];

      if (date_range) {
        conditions.push(
          ...inDateRangeConds(
            eb.ref("arkhamdb_decklist.date_creation"),
            date_range,
          ),
        );
      }

      if (required_cards.length) {
        const requiredCond = requiredSlotsCond({
          slots: eb.ref("arkhamdb_decklist.slots"),
          sideSlots: eb.ref("arkhamdb_decklist.side_slots"),
          analyzeSideDecks: analyze_side_decks,
          requiredCards: required_cards,
        });

        if (requiredCond) {
          conditions.push(requiredCond);
        }
      }

      return db
        .selectFrom("arkhamdb_decklist")
        .select(["slots", "side_slots"])
        .where(eb.and(conditions));
    })
    .selectFrom("investigator_decks")
    .crossJoinLateral(
      analyze_side_decks
        ? sql<{ card_code: string }>`jsonb_object_keys(
            CASE
              WHEN investigator_decks.side_slots IS NOT NULL
                THEN investigator_decks.slots || investigator_decks.side_slots
              ELSE investigator_decks.slots
            END
          )`.as("card_code")
        : sql<{ card_code: string }>`jsonb_object_keys(
            investigator_decks.slots
          )`.as("card_code"),
    )
    .select([
      sql<string>`card_code`.as("card_code"),
      sql<number>`COUNT(*)::int`.as("decks_with_card"),
      sql<number>`(SELECT COUNT(*)::int FROM investigator_decks)`.as(
        "decks_analyzed",
      ),
    ])
    .groupBy(sql`card_code`)
    .orderBy(sql`card_code`, "asc")
    .execute();

  const recommendations = inclusions.reduce((acc, inc) => {
    acc.push({
      card_code: inc.card_code,
      decks_matched: inc.decks_with_card,
      recommendation:
        Math.round((inc.decks_with_card / inc.decks_analyzed) * 100_00) / 100,
    });

    return acc;
  }, [] as unknown[]);

  return formatRecommendations(inclusions[0]?.decks_analyzed, recommendations);
}

export async function getRecommendationsByPercentileRank(
  db: Database,
  req: RecommendationsRequest,
) {
  const {
    analyze_side_decks,
    canonical_investigator_code,
    date_range,
    required_cards,
  } = req;

  const inclusions = await db
    .with(
      (cte) =>
        required_cards.length
          ? cte("deck_scope")
          : cte("deck_scope").notMaterialized(),
      (db) =>
        db
          .selectFrom("arkhamdb_decklist")
          .select(["slots", "side_slots", "canonical_investigator_code"])
          .where((eb) => {
            const conditions = [
              ...deckFilterConds(
                eb.ref("is_duplicate"),
                eb.ref("is_searchable"),
              ),
              eb("like_count", ">", 0),
            ];

            if (date_range) {
              conditions.push(
                ...inDateRangeConds(eb.ref("date_creation"), date_range),
              );
            }

            if (required_cards.length) {
              const requiredCond = requiredSlotsCond({
                analyzeSideDecks: analyze_side_decks,
                slots: eb.ref("slots"),
                sideSlots: eb.ref("side_slots"),
                requiredCards: required_cards,
              });

              if (requiredCond) {
                conditions.push(requiredCond);
              }
            }

            return eb.and(conditions);
          }),
    )
    .with("by_investigator", (db) =>
      db
        .selectFrom("deck_scope")
        .select([
          "canonical_investigator_code",
          sql<number>`COUNT(*)::numeric`.as("total_decks"),
          sql<number>`SUM(COUNT(*)) OVER()::int`.as("decks_analyzed"),
        ])
        .groupBy("canonical_investigator_code"),
    )
    .with("card_occurrences", (db) => {
      const mainSlots = db
        .selectFrom("deck_scope")
        .select([
          "canonical_investigator_code",
          sql<string>`jsonb_object_keys(slots)`.as("card_code"),
        ]);

      if (!analyze_side_decks) return mainSlots;

      return mainSlots.unionAll((db) =>
        db
          .selectFrom("deck_scope")
          .select([
            "canonical_investigator_code",
            sql<string>`jsonb_object_keys(side_slots)`.as("card_code"),
          ])
          .where("side_slots", "is not", null),
      );
    })
    .with("by_card_used", (db) =>
      db
        .selectFrom("card_occurrences")
        .select([
          "card_code",
          "canonical_investigator_code",
          sql<number>`COUNT(*)::numeric`.as("deck_count"),
        ])
        .groupBy(["canonical_investigator_code", "card_code"]),
    )
    .with("percentiles", (db) =>
      db
        .selectFrom("by_card_used")
        .innerJoin(
          "by_investigator",
          "by_card_used.canonical_investigator_code",
          "by_investigator.canonical_investigator_code",
        )
        .select([
          "by_card_used.card_code",
          "by_card_used.canonical_investigator_code",
          "by_investigator.decks_analyzed",
          sql<number>`ROUND(
            PERCENT_RANK() OVER (
              PARTITION BY by_card_used.card_code
              ORDER BY (by_card_used.deck_count / by_investigator.total_decks)
            )::NUMERIC * 100, 2
          )::float`.as("percentile_rank"),
        ])
        .where(
          sql`(by_card_used.deck_count / by_investigator.total_decks)`,
          ">",
          "0.0075",
        ),
    )
    .selectFrom("percentiles")
    .select(["card_code", "decks_analyzed", "percentile_rank"])
    .where("canonical_investigator_code", "=", canonical_investigator_code)
    .execute();

  const recommendations = inclusions.map((inc) => ({
    card_code: inc.card_code,
    recommendation: inc.percentile_rank,
  }));

  return formatRecommendations(inclusions[0]?.decks_analyzed, recommendations);
}

export async function findCanonicalInvestigatorCode(
  db: Database,
  code: string,
) {
  const [frontCode, backCode] = code.split("-");

  if (!frontCode || !backCode) {
    return null;
  }

  if (frontCode === backCode) {
    const card = await getCardSummaryById(db, frontCode);
    if (card.type_code !== "investigator") {
      return null;
    }

    return `${card.code}-${card.code}`;
  }

  const [front, back] = await Promise.all([
    getCardSummaryById(db, frontCode),
    getCardSummaryById(db, backCode),
  ]);

  if (front.type_code !== "investigator" || back.type_code !== "investigator") {
    return null;
  }

  return `${front.code}-${back.code}`;
}

function formatRecommendations(
  decksAnalyzed: number | undefined,
  recommendations: unknown[],
) {
  const empty = !recommendations.length || !decksAnalyzed;

  return empty
    ? { decksAnalyzed: 0, recommendations: [] }
    : { decksAnalyzed, recommendations };
}

async function getCardSummaryById(db: Database, code: string) {
  const card = await db
    .selectFrom("card")
    .select(["code", "type_code"])
    .where("id", "=", ({ fn, val }) => fn<string>("resolve_card", [val(code)]))
    .limit(1)
    .executeTakeFirst();

  assert(card, `Card with code ${code} not found in database.`);

  return card;
}
