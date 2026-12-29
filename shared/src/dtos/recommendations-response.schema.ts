import * as z from "zod/mini";

export const RecommendationSchema = z.object({
  card_code: z.string().check(z.maxLength(72)),
  recommendation: z.number(),
  decks_matched: z.optional(z.number()),
});

export const RecommendationsResponseSchema = z.object({
  data: z.object({
    recommendations: z.object({
      decks_analyzed: z.number(),
      recommendations: z.array(RecommendationSchema),
    }),
  }),
});

export type Recommendation = z.infer<typeof RecommendationSchema>;

export type RecommendationsResponse = z.infer<
  typeof RecommendationsResponseSchema
>;
