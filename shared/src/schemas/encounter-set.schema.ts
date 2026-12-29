import * as z from "zod/mini";

export const JsonDataEncounterSetSchema = z.object({
  code: z.string(),
  name: z.string(),
});

export type JsonDataEncounterSet = z.infer<typeof JsonDataEncounterSetSchema>;

export const EncounterSetSchema = z.extend(JsonDataEncounterSetSchema, {
  real_name: z.string(),
  pack_code: z.string(),
  icon_url: z.nullish(z.string()),
  position: z.nullish(z.number()),
  official: z.nullish(z.boolean()),
});

export type EncounterSet = z.infer<typeof EncounterSetSchema>;
