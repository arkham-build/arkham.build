import * as z from "zod/mini";

export const JsonDataCycleSchema = z.object({
  code: z.string(),
  name: z.string(),
  position: z.number(),
});

export type JsonDataCycle = z.infer<typeof JsonDataCycleSchema>;

export const CycleSchema = z.extend(JsonDataCycleSchema, {
  image_url: z.nullish(z.string()),
  name: z.nullish(z.string()),
  official: z.nullish(z.boolean()),
  real_name: z.string(),
});

export type Cycle = z.infer<typeof CycleSchema>;
