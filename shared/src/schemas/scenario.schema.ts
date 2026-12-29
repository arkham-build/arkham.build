import * as z from "zod/mini";

export const JsonDataScenarioSchema = z.object({
  name: z.string(),
  code: z.string(),
  campaign_code: z.nullish(z.string()),
  campaign_guide_location: z.nullish(z.int().check(z.positive())),
  encounter_sets: z.array(
    z.object({
      code: z.string(),
      cards: z.nullish(z.array(z.string())),
    }),
  ),
  rules_insert_url: z.nullish(z.url()),
  variant_of_code: z.nullish(z.string()),
});

export type JsonDataScenario = z.infer<typeof JsonDataScenarioSchema>;

export const JsonDataScenarioTranslationSchema = z.object({
  campaign_guide_location: z.nullish(z.int().check(z.positive())),
  code: z.string(),
  name: z.optional(z.string()),
  rules_insert_url: z.optional(z.url()),
});

export type JsonDataScenarioTranslation = z.infer<
  typeof JsonDataScenarioTranslationSchema
>;

export const ScenarioSchema = z.extend(JsonDataScenarioSchema, {
  name: z.optional(z.string()),
  real_campaign_guide_location: z.nullish(z.int().check(z.positive())),
  real_name: z.string(),
  real_rules_insert_url: z.nullish(z.url()),
});

export type Scenario = z.infer<typeof ScenarioSchema>;
