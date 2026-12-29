import * as z from "zod/mini";
import { PackCodesSchema } from "../lib/pack-codes.ts";
import {
  coerceStringArray,
  coerceStringBoolean,
} from "../lib/search-params.ts";
import { DateRangeSchema } from "./date-range.schema.ts";

export const DECKLIST_SEARCH_CARD_FILTER_LIMIT = 50;

export const DecklistSearchRequestSchema = z.object({
  analyze_side_decks: z._default(
    z.pipe(z.transform(coerceStringBoolean), z.boolean()),
    false,
  ),
  author_name: z.optional(z.string().check(z.maxLength(255))),
  canonical_investigator_code: z.optional(z.string()),
  description_length: z.optional(
    z.pipe(z.coerce.number(), z.int().check(z.minimum(0), z.maximum(1000))),
  ),
  date_range: z.nullish(DateRangeSchema),
  excluded: z.optional(
    z.pipe(
      z.transform(coerceStringArray),
      z.array(z.string()).check(z.maxLength(DECKLIST_SEARCH_CARD_FILTER_LIMIT)),
    ),
  ),
  investigator_factions: z.optional(
    z.pipe(z.transform(coerceStringArray), z.array(z.string())),
  ),
  limit: z._default(
    z.optional(
      z.pipe(z.coerce.number(), z.int().check(z.minimum(1), z.maximum(100))),
    ),
    10,
  ),
  name: z.optional(z.string().check(z.maxLength(255))),
  offset: z._default(
    z.optional(z.pipe(z.coerce.number(), z.int().check(z.minimum(0)))),
    0,
  ),
  packCodes: z.optional(PackCodesSchema),
  required: z.optional(
    z.pipe(
      z.transform(coerceStringArray),
      z.array(z.string()).check(z.maxLength(DECKLIST_SEARCH_CARD_FILTER_LIMIT)),
    ),
  ),
  sort_by: z._default(
    z.enum(["user_reputation", "date", "likes", "popularity"]),
    "popularity",
  ),
  sort_dir: z._default(z.optional(z.enum(["asc", "desc"])), "desc"),
  taboo_id: z.optional(z.pipe(z.coerce.number(), z.int().check(z.positive()))),
  xp: z.optional(
    z.tuple([
      z.pipe(z.coerce.number(), z.int().check(z.minimum(0))),
      z.pipe(z.coerce.number(), z.int().check(z.minimum(0))),
    ]),
  ),
});

export type DecklistSearchRequest = z.infer<typeof DecklistSearchRequestSchema>;
