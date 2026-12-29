import * as z from "zod/mini";

export const JsonDataErrataSchema = z.discriminatedUnion("type", [
  z.object({
    citation: z.string(),
    cycles: z.nullish(z.array(z.string())),
    ruling: z.string(),
    scenario_codes: z.nullish(z.array(z.string())),
    type: z.literal("campaign_errata"),
  }),
  z.object({
    card_codes: z.nullish(z.array(z.string())),
    citation: z.string(),
    ruling: z.string(),
    type: z.literal("card_errata"),
  }),
  z.object({
    ruling: z.string(),
    section: z.string(),
    citation: z.string(),
    type: z.literal("rulebook_errata"),
  }),
]);

export type JsonDataErrata = z.infer<typeof JsonDataErrataSchema>;

export const ErrataSchema = z.intersection(
  JsonDataErrataSchema,
  z.object({
    id: z.number(),
    position: z.number(),
  }),
);

export type Errata = z.infer<typeof ErrataSchema>;
