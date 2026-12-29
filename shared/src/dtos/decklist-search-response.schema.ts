import * as z from "zod/mini";
import { ArkhamDbDecklistSchema } from "../schemas/arkhamdb-decklist.schema.ts";

// TECH DEBT: legacy deck format
const DecklistSearchResultSchema = z.pipe(
  z.extend(ArkhamDbDecklistSchema, {
    date_creation: z.coerce.string(),
    date_update: z._default(z.coerce.string(), ""),
    description_md: z._default(z.string(), ""),
    meta: z._default(
      z.pipe(
        z.transform((val) => JSON.stringify(val)),
        z.string(),
      ),
      "{}",
    ),
    source: z._default(z.string(), "arkhamdb"),
    tags: z._default(z.string(), ""),
    user_name: z.string(),
    user_reputation: z.pipe(z.coerce.number(), z.int().check(z.minimum(0))),
    version: z._default(z.string(), "1.0"),
  }),
  z.transform(({ side_slots, ignore_deck_limit_slots, ...rest }) => ({
    ...rest,
    sideSlots: side_slots,
    ignoreDeckLimitSlots: ignore_deck_limit_slots,
  })),
);

export const DecklistSearchResponseSchema = z.object({
  meta: z.object({
    limit: z.int().check(z.minimum(1), z.maximum(100)),
    offset: z.int().check(z.minimum(0)),
    total: z.pipe(z.coerce.number(), z.int().check(z.minimum(0))),
  }),
  data: z.array(DecklistSearchResultSchema),
});

export type DecklistSearchResult = z.infer<typeof DecklistSearchResultSchema>;

export type DecklistSearchResponse = z.infer<
  typeof DecklistSearchResponseSchema
>;
