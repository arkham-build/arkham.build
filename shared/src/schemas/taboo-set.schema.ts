import * as z from "zod/mini";
import { JsonDataCardSchema } from "./card.schema.ts";

export const JsonDataTabooSetSchema = z.object({
  id: z.number(),
  code: z.string(),
  date_start: z.string(),
  cards: z.array(
    z.extend(z.partial(JsonDataCardSchema), {
      replacement_text: z.nullish(z.string()),
      replacement_back_text: z.nullish(z.string()),
    }),
  ),
});

export type JsonDataTabooSet = z.infer<typeof JsonDataTabooSetSchema>;

export const TabooSetSchema = z.object({
  card_count: z.number(),
  date: z.string(),
  id: z.number(),
  name: z.string(),
});

export type TabooSet = z.infer<typeof TabooSetSchema>;
