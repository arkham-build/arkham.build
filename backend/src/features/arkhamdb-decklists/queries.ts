import {
  DECKLIST_SEARCH_MAX_XP,
  type DecklistMetaResponse,
  DecklistMetaResponseSchema,
  type DecklistSearchRequest,
  DecklistSearchResponseSchema,
} from "@arkham-build/shared";
import { type ExpressionBuilder, sql } from "kysely";
import type { Database } from "../../db/db.ts";
import type { Card, DB } from "../../db/schema.types.ts";
import {
  canonicalInvestigatorCodeCond,
  deckFilterConds,
  excludedSlotsCond,
  inDateRangeConds,
  inXpRangeConds,
  type NormalizedDateRange,
  normalizeDateRange,
  packCompatibilityCond,
  requiredSlotsCond,
} from "../../lib/decklist-query-helpers.ts";
import { decodePackCodes } from "./pack-codes.ts";

const DEFAULT_UNFILTERED_START_DATE_MS = Date.parse("2016-09");

type UnfilteredCountCacheState = {
  entries: Map<
    string,
    {
      count?: number;
      pending?: Promise<number>;
    }
  >;
  version: string;
};

const unfilteredCountCaches = new WeakMap<
  Database,
  UnfilteredCountCacheState
>();

export async function findDecklistMetaById(
  db: Database,
  id: number,
): Promise<DecklistMetaResponse | undefined> {
  const res = await db
    .selectFrom("arkhamdb_decklist")
    .innerJoin("arkhamdb_user", "arkhamdb_user.id", "arkhamdb_decklist.user_id")
    .select([
      "date_creation",
      "like_count",
      "user_id",
      "description_word_count",
      "arkhamdb_user.name as user_name",
      "arkhamdb_user.reputation as user_reputation",
    ])
    .where("arkhamdb_decklist.id", "=", id)
    .executeTakeFirst();

  if (!res) {
    return undefined;
  }

  return DecklistMetaResponseSchema.parse(res);
}

export async function searchDecklists(
  db: Database,
  search: DecklistSearchRequest,
) {
  const decodedPackCodes =
    search.packCodes != null ? decodePackCodes(search.packCodes) : undefined;

  const packCodesFilter =
    decodedPackCodes && (await hasIncompatiblePackMask(db, decodedPackCodes))
      ? decodedPackCodes
      : undefined;

  const now = new Date();
  const dateRangeBounds = search.date_range
    ? normalizeDateRange(search.date_range, now)
    : undefined;

  const buildConditions = (
    eb: ExpressionBuilder<
      DB & {
        investigator: Card;
      },
      "arkhamdb_decklist" | "investigator"
    >,
  ) => {
    const conds = deckFilterConds(
      eb.ref("is_duplicate"),
      eb.ref("is_searchable"),
    );

    if (search.canonical_investigator_code) {
      conds.push(
        canonicalInvestigatorCodeCond(
          eb.ref("arkhamdb_decklist.canonical_investigator_code"),
          search.canonical_investigator_code,
        ),
      );
    }

    if (dateRangeBounds) {
      conds.push(
        ...inDateRangeConds(
          eb.ref("arkhamdb_decklist.date_creation"),
          dateRangeBounds,
        ),
      );
    }

    if (search.required?.length) {
      const requiredCond = requiredSlotsCond({
        slots: eb.ref("arkhamdb_decklist.slots"),
        sideSlots: eb.ref("arkhamdb_decklist.side_slots"),
        analyzeSideDecks: search.analyze_side_decks,
        requiredCards: search.required,
      });

      if (requiredCond) {
        conds.push(requiredCond);
      }
    }

    if (search.excluded?.length) {
      const excludedCond = excludedSlotsCond({
        slots: eb.ref("arkhamdb_decklist.slots"),
        sideSlots: eb.ref("arkhamdb_decklist.side_slots"),
        analyzeSideDecks: search.analyze_side_decks,
        requiredCards: search.excluded,
      });

      if (excludedCond) {
        conds.push(excludedCond);
      }
    }

    if (packCodesFilter) {
      conds.push(
        packCompatibilityCond({
          analyzeSideDecks: search.analyze_side_decks,
          decklistId: eb.ref("arkhamdb_decklist.id"),
          selectedPackCodes: packCodesFilter,
        }),
      );
    }

    if (search.name) {
      conds.push(
        eb(eb.ref("arkhamdb_decklist.name"), "ilike", `%${search.name}%`),
      );
    }

    if (search.taboo_id != null) {
      conds.push(
        eb(eb.ref("arkhamdb_decklist.taboo_id"), "=", search.taboo_id),
      );
    }

    if (search.investigator_factions?.length) {
      conds.push(
        eb(
          eb.ref("investigator.faction_code"),
          "in",
          search.investigator_factions,
        ),
      );
    }

    if (search.description_length) {
      conds.push(
        eb(
          sql`char_length(arkhamdb_decklist.description_md)`,
          ">=",
          search.description_length,
        ),
      );
    }

    if (
      search.xp &&
      (search.xp[0] > 0 || search.xp[1] < DECKLIST_SEARCH_MAX_XP)
    ) {
      conds.push(
        ...inXpRangeConds(eb.ref("arkhamdb_decklist.xp_required"), search.xp),
      );
    }

    return eb.and(conds);
  };

  const baseDataQuery = db
    .selectFrom("arkhamdb_decklist")
    .innerJoin("arkhamdb_user", "arkhamdb_user.id", "arkhamdb_decklist.user_id")
    .innerJoin(
      "card as investigator",
      "investigator.id",
      "arkhamdb_decklist.investigator_code",
    )
    .where(buildConditions)
    .$if(Boolean(search.author_name), (qb) =>
      qb.where("arkhamdb_user.name", "ilike", `%${search.author_name}%`),
    );

  const unfilteredCountKey = getUnfilteredCountCacheKey(
    search,
    packCodesFilter,
    dateRangeBounds,
    now,
  );

  const countPromise =
    unfilteredCountKey != null
      ? getCachedUnfilteredDecklistCount(
          db,
          unfilteredCountKey,
          buildConditions,
        )
      : countFilteredDecklists(db, search.author_name, buildConditions);

  const dataPromise =
    search.sort_by === "popularity"
      ? baseDataQuery
          .crossJoin(
            db
              .selectFrom("arkhamdb_ranking_cache")
              .select(["max_like_count", "max_reputation"])
              .where("arkhamdb_ranking_cache.id", "=", 1)
              .as("arkhamdb_ranking_cache"),
          )
          .selectAll("arkhamdb_decklist")
          .select([
            "arkhamdb_user.name as user_name",
            "arkhamdb_user.reputation as user_reputation",
            "investigator.faction_code as investigator_faction_code",
            sql<number>`
              CASE WHEN arkhamdb_decklist.like_count >= 5 THEN 1.0::double precision ELSE 0.0::double precision END +
              (LN((arkhamdb_decklist.like_count + 1)::double precision) / LN((arkhamdb_ranking_cache.max_like_count + 1)::double precision)) * 0.6::double precision +
              EXP(-0.006::double precision * GREATEST(0.0::double precision, EXTRACT(EPOCH FROM (CURRENT_DATE - arkhamdb_decklist.date_creation))::double precision / 86400.0::double precision - 30.0::double precision)) * 0.4::double precision
            `.as("ranking_score"),
          ])
          .orderBy(sql.ref("ranking_score"), search.sort_dir)
          .limit(search.limit)
          .offset(search.offset)
          .execute()
      : baseDataQuery
          .selectAll("arkhamdb_decklist")
          .select([
            "arkhamdb_user.name as user_name",
            "arkhamdb_user.reputation as user_reputation",
            "investigator.faction_code as investigator_faction_code",
          ])
          .orderBy((eb) => {
            if (search.sort_by === "user_reputation") {
              return eb.ref("arkhamdb_user.reputation");
            }
            if (search.sort_by === "date") {
              return eb.ref("arkhamdb_decklist.date_creation");
            }

            return eb.ref("arkhamdb_decklist.like_count");
          }, search.sort_dir)
          .limit(search.limit)
          .offset(search.offset)
          .execute();

  const [totalCount, data] = await Promise.all([countPromise, dataPromise]);

  return DecklistSearchResponseSchema.parse({
    data,
    meta: {
      limit: search.limit,
      offset: search.offset,
      total: totalCount || data.length,
    },
  });
}

function getUnfilteredCountCacheKey(
  search: DecklistSearchRequest,
  packCodesFilter: string | undefined,
  dateRangeBounds: NormalizedDateRange | undefined,
  now: Date,
) {
  if (
    search.canonical_investigator_code ||
    search.required?.length ||
    search.excluded?.length ||
    packCodesFilter ||
    search.author_name ||
    search.name ||
    search.taboo_id != null ||
    search.investigator_factions?.length ||
    search.description_length ||
    (search.xp && (search.xp[0] > 0 || search.xp[1] < DECKLIST_SEARCH_MAX_XP))
  ) {
    return null;
  }

  if (!dateRangeBounds) {
    return "all";
  }

  // Cache only the default start date with no upper bound, or with the current or next month start.
  const { endDate, startDate } = dateRangeBounds;
  if (startDate.getTime() !== DEFAULT_UNFILTERED_START_DATE_MS) {
    return null;
  }

  if (!endDate) {
    return `${startDate.toISOString()}:unbounded`;
  }

  const endTime = endDate.getTime();
  const currentMonthStartMs = Date.UTC(now.getFullYear(), now.getMonth(), 1);
  const nextMonthStartMs = Date.UTC(now.getFullYear(), now.getMonth() + 1, 1);

  return endTime === currentMonthStartMs || endTime === nextMonthStartMs
    ? `${startDate.toISOString()}:${endDate.toISOString()}`
    : null;
}

async function hasIncompatiblePackMask(
  db: Database,
  selectedPackCodes: string,
) {
  const result = await sql<{
    has_any: boolean;
    has_incompatible: boolean;
  }>`
    SELECT
      EXISTS (SELECT 1 FROM canonical_card_pack_codes) AS has_any,
      EXISTS (
        SELECT 1
        FROM canonical_card_pack_codes
        WHERE (pack_codes & ${selectedPackCodes}::bit(512)) = B'0'::bit(512)
      ) AS has_incompatible
  `.execute(db);

  const row = result.rows[0];
  return !row?.has_any || row.has_incompatible;
}

type DecklistFilterBuilder = (
  eb: ExpressionBuilder<
    DB & { investigator: Card },
    "arkhamdb_decklist" | "investigator"
  >,
) => ReturnType<
  ExpressionBuilder<
    DB & { investigator: Card },
    "arkhamdb_decklist" | "investigator"
  >["and"]
>;

async function countFilteredDecklists(
  db: Database,
  authorName: string | undefined,
  buildConditions: DecklistFilterBuilder,
) {
  const query = db
    .selectFrom("arkhamdb_decklist")
    .innerJoin(
      "card as investigator",
      "investigator.id",
      "arkhamdb_decklist.investigator_code",
    )
    .$if(Boolean(authorName), (qb) =>
      qb
        .innerJoin(
          "arkhamdb_user",
          "arkhamdb_user.id",
          "arkhamdb_decklist.user_id",
        )
        .where("arkhamdb_user.name", "ilike", `%${authorName}%`),
    )
    .where(buildConditions)
    .select(sql<number>`count(*)::int`.as("count"));

  const result = await query.executeTakeFirst();
  return result?.count ?? 0;
}

async function getUnfilteredCountCacheVersion(db: Database) {
  const result = await sql<{
    cards_updated_at: Date | null;
    ranking_updated_at: Date | null;
  }>`
    SELECT
      (SELECT updated_at FROM arkhamdb_ranking_cache WHERE id = 1) AS ranking_updated_at,
      (SELECT cards_updated_at FROM data_version WHERE locale = 'en') AS cards_updated_at
  `.execute(db);

  const row = result.rows[0];
  if (!row?.ranking_updated_at || !row.cards_updated_at) {
    return null;
  }

  return `${row.ranking_updated_at.valueOf()}:${row.cards_updated_at.valueOf()}`;
}

async function getCachedUnfilteredDecklistCount(
  db: Database,
  cacheKey: string,
  buildConditions: DecklistFilterBuilder,
) {
  const version = await getUnfilteredCountCacheVersion(db);
  if (version == null) {
    return await countFilteredDecklists(db, undefined, buildConditions);
  }

  let state = unfilteredCountCaches.get(db);
  if (state?.version !== version) {
    state = { entries: new Map(), version };
    unfilteredCountCaches.set(db, state);
  }

  const cached = state.entries.get(cacheKey);
  if (cached) {
    if (cached.count !== undefined) return cached.count;
    if (cached.pending) return await cached.pending;
  }

  const entry: { count?: number; pending?: Promise<number> } = {};
  const entries = state.entries;
  const pending = countFilteredDecklists(db, undefined, buildConditions).then(
    (count) => {
      if (entries.get(cacheKey) === entry) {
        entries.set(cacheKey, { count });
      }
      return count;
    },
    (error) => {
      if (entries.get(cacheKey) === entry) {
        entries.delete(cacheKey);
      }
      throw error;
    },
  );

  entry.pending = pending;
  entries.set(cacheKey, entry);

  return await pending;
}
