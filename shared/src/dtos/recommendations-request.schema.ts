import * as z from "zod/mini";
import {
  coerceStringArray,
  coerceStringBoolean,
} from "../lib/search-params.ts";
import { DateRangeSchema } from "./date-range.schema.ts";

export const RECOMMENDATIONS_REQUIRED_CARDS_LIMIT = 50;

export const RecommendationsRequestSchema = z.object({
  analysis_algorithm: z._default(
    z.optional(z.enum(["absolute_rank", "percentile_rank"])),
    "absolute_rank",
  ),
  analyze_side_decks: z._default(
    z.optional(z.pipe(z.transform(coerceStringBoolean), z.boolean())),
    true,
  ),
  author_name: z.optional(z.string().check(z.maxLength(255))),
  canonical_investigator_code: z.string(),
  date_range: DateRangeSchema,
  required_cards: z._default(
    z.optional(
      z.pipe(
        z.transform(coerceStringArray),
        z
          .array(z.string())
          .check(z.maxLength(RECOMMENDATIONS_REQUIRED_CARDS_LIMIT)),
      ),
    ),
    [],
  ),
});

export type RecommendationsRequest = z.infer<
  typeof RecommendationsRequestSchema
>;
