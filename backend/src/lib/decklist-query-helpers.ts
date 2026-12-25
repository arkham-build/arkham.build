import { type DateRange, DECKLIST_SEARCH_MAX_XP } from "@arkham-build/shared";
import { type Expression, expressionBuilder, sql } from "kysely";
import type { DB } from "../db/schema.types.ts";

export function canonicalInvestigatorCodeCond(
  canonicalInvestigatorCode: Expression<string>,
  target: string,
) {
  const eb = expressionBuilder<DB>();
  return eb(
    canonicalInvestigatorCode,
    "=",
    sql<string>`resolve_card(split_part(${target}, '-', 1)) || '-' || resolve_card(split_part(${target}, '-', 2))`,
  );
}

export function deckFilterConds(
  isDuplicate: Expression<boolean | null>,
  isSearchable: Expression<boolean | null>,
) {
  const eb = expressionBuilder<DB>();
  return [
    eb(isDuplicate, "!=", eb.lit(true)),
    eb(isSearchable, "=", eb.lit(true)),
  ];
}

export function excludedSlotsCond({
  analyzeSideDecks,
  requiredCards,
  sideSlots,
  slots,
}: {
  analyzeSideDecks: boolean;
  requiredCards: string[];
  sideSlots: Expression<unknown>;
  slots: Expression<unknown>;
}) {
  const uniqueCards = [...new Set(requiredCards)];
  if (!uniqueCards.length) return undefined;

  const eb = expressionBuilder<DB>();
  const filter = resolvedCardCodesSql(uniqueCards);

  const and = [eb.not(eb(slots, "?|", filter))];

  if (analyzeSideDecks) {
    and.push(
      eb.or([
        eb(sideSlots, "is", sql.lit(null)),
        eb.not(eb(sideSlots, "?|", filter)),
      ]),
    );
  }

  return eb.and(and);
}

export function packCompatibilityCond({
  analyzeSideDecks,
  decklistId,
  selectedPackCodes,
}: {
  analyzeSideDecks: boolean;
  decklistId: Expression<number>;
  selectedPackCodes: string;
}) {
  const eb = expressionBuilder<DB>();

  if (analyzeSideDecks) {
    return eb.and([
      sql<boolean>`
        NOT EXISTS (
          SELECT 1
          FROM slots_pack_mask
          WHERE slots_pack_mask.decklist_id = ${decklistId}
            AND (slots_pack_mask.pack_mask & ${selectedPackCodes}::bit(512)) = B'0'::bit(512)
        )
      `,
    ]);
  }

  return eb.and([
    sql<boolean>`
      NOT EXISTS (
        SELECT 1
        FROM slots_pack_mask
        WHERE slots_pack_mask.decklist_id = ${decklistId}
          AND NOT slots_pack_mask.is_side_deck
          AND (slots_pack_mask.pack_mask & ${selectedPackCodes}::bit(512)) = B'0'::bit(512)
      )
    `,
  ]);
}

export type NormalizedDateRange = {
  endDate: Date | undefined;
  startDate: Date;
};

export function normalizeDateRange(
  dateRange: DateRange,
  now = new Date(),
): NormalizedDateRange {
  const startDate = new Date(dateRange[0]);
  const endDate = new Date(dateRange[1]);

  const hasUpperBound =
    endDate.getFullYear() !== now.getFullYear() ||
    endDate.getMonth() !== now.getMonth();

  return {
    endDate: hasUpperBound ? endDate : undefined,
    startDate,
  };
}

export function inDateRangeConds(
  dateCreation: Expression<Date>,
  dateRange: DateRange | NormalizedDateRange,
) {
  const eb = expressionBuilder<DB>();
  const { endDate, startDate } = Array.isArray(dateRange)
    ? normalizeDateRange(dateRange)
    : dateRange;

  const conds = [eb(dateCreation, ">=", startDate)];

  if (endDate) {
    conds.push(eb(dateCreation, "<=", endDate));
  }

  return conds;
}

export function inXpRangeConds(
  xpRequired: Expression<number | null>,
  xp: [number, number],
) {
  const eb = expressionBuilder<DB>();
  const [min, max] = xp;

  const conds = [eb(xpRequired, "is not", sql.lit(null))];

  if (min > 0) conds.push(eb(xpRequired, ">=", min));
  if (max < DECKLIST_SEARCH_MAX_XP) conds.push(eb(xpRequired, "<=", max));

  return conds;
}

export function requiredSlotsCond({
  analyzeSideDecks,
  requiredCards,
  sideSlots,
  slots,
}: {
  analyzeSideDecks: boolean;
  requiredCards: string[];
  sideSlots: Expression<unknown>;
  slots: Expression<unknown>;
}) {
  const uniqueCards = [...new Set(requiredCards)];
  if (!uniqueCards.length) return undefined;

  const eb = expressionBuilder<DB>();

  if (!analyzeSideDecks) {
    return eb(slots, "?&", resolvedCardCodesSql(uniqueCards));
  }

  // Test each card across both JSONB columns so PostgreSQL can use both GIN indexes.
  return eb.and(
    uniqueCards.map((card) => {
      const resolved = sql<string>`resolve_card(${card})`;
      return eb.or([
        eb(slots, "?", resolved),
        eb.and([
          eb(sideSlots, "is not", sql.lit(null)),
          eb(sideSlots, "?", resolved),
        ]),
      ]);
    }),
  );
}

function resolvedCardCodesSql(cardCodes: string[]) {
  return sql<
    string[]
  >`ARRAY[${sql.join(cardCodes.map((c) => sql`resolve_card(${c})`))}]::text[]`;
}
