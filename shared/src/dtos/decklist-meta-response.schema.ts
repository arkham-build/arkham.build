import * as z from "zod/mini";

export const DecklistMetaResponseSchema = z.object({
  date_creation: z.coerce.string(),
  description_word_count: z.pipe(
    z.coerce.number(),
    z.int().check(z.minimum(0)),
  ),
  like_count: z.pipe(z.coerce.number(), z.int().check(z.minimum(0))),
  user_id: z.pipe(z.coerce.number(), z.int().check(z.minimum(1))),
  user_name: z.string(),
  user_reputation: z.pipe(z.coerce.number(), z.int().check(z.minimum(0))),
});

export type DecklistMetaResponse = z.infer<typeof DecklistMetaResponseSchema>;
