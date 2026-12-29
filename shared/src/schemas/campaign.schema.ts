import * as z from "zod/mini";

export const JsonDataCampaignSchema = z.object({
  campaign_guide_url: z.nullish(z.url()),
  code: z.string(),
  cycle_code: z.string(),
  name: z.string(),
  scenarios: z.array(z.string()),
  variant_of_code: z.nullish(z.string()),
});

export type JsonDataCampaign = z.infer<typeof JsonDataCampaignSchema>;

export const JsonDataCampaignTranslationSchema = z.object({
  campaign_guide_url: z.optional(z.url()),
  code: z.string(),
  name: z.optional(z.string()),
});

export type JsonDataCampaignTranslation = z.infer<
  typeof JsonDataCampaignTranslationSchema
>;

export const CampaignSchema = z.extend(JsonDataCampaignSchema, {
  name: z.optional(z.string()),
  real_campaign_guide_url: z.nullish(z.url()),
  real_name: z.string(),
});

export type Campaign = z.infer<typeof CampaignSchema>;
