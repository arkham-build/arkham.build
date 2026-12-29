import * as z from "zod/mini";

export const JsonDataRulesVersionSchema = z.object({
  citation: z.string(),
  date: z.string(),
});

export type JsonDataRulesVersion = z.infer<typeof JsonDataRulesVersionSchema>;
