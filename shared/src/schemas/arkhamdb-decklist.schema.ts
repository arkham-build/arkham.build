import * as z from "zod/mini";

export const ArkhamDbDecklistSchema = z.object({
  canonical_investigator_code: z.string(),
  date_creation: z.date(),
  date_update: z.nullable(z.date()),
  description_md: z.nullable(z.string()),
  exile_string: z.nullable(z.string()),
  id: z.number(),
  ignore_deck_limit_slots: z.nullable(z.record(z.string(), z.number())),
  investigator_code: z.string(),
  investigator_name: z.string(),
  like_count: z.number(),
  meta: z.nullable(
    z.pipe(
      z.transform((val) => JSON.stringify(val)),
      z.string(),
    ),
  ), // backwards compatibility
  name: z.string(),
  next_deck: z.nullable(z.number()),
  previous_deck: z.nullable(z.number()),
  side_slots: z.nullable(z.record(z.string(), z.number())),
  slots: z.record(z.string(), z.number()),
  taboo_id: z.nullable(z.number()),
  tags: z.nullable(z.string()),
  user_id: z.number(),
  version: z.nullable(z.string()),
  xp: z.nullable(z.number()),
  xp_adjustment: z.nullable(z.number()),
  xp_spent: z.nullable(z.number()),
});
