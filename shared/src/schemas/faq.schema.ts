import * as z from "zod/mini";

const FaqContentSchema = z.object({
  card_codes: z.nullish(z.array(z.string())),
  cycles: z.nullish(z.array(z.string())),
  scenario_codes: z.nullish(z.array(z.string())),
  question: z.string(),
  ruling: z.string(),
});

export const JsonDataFaqSchema = z.discriminatedUnion("type", [
  z.extend(FaqContentSchema, {
    type: z.literal("faq"),
    citation: z.string(),
  }),
  z.extend(FaqContentSchema, {
    type: z.literal("rules-form"),
    citation: z._default(z.string(), "rules-form"),
    date: z.iso.date(),
  }),
]);

export type JsonDataFaq = z.infer<typeof JsonDataFaqSchema>;

export const FaqSchema = z.extend(FaqContentSchema, {
  type: z.enum(["faq", "rules-form"]),
  citation: z.string(),
  date: z.pipe(
    z.nullish(z.iso.date()),
    z.transform((date) => date ?? undefined),
  ),
  id: z.number(),
  position: z.number(),
});

export type Faq = z.infer<typeof FaqSchema>;
