import { DeckProblemSchema, SlotsSchema } from "@arkham-build/shared";
import * as z from "zod/mini";

const SafeSlotsSchema = z.pipe(
  z.transform((value) => (Array.isArray(value) ? {} : value)),
  z.nullish(SlotsSchema),
);

const SafeRequiredSlotsSchema = z.pipe(
  z.transform((value) => (Array.isArray(value) ? {} : value)),
  SlotsSchema,
);

export const ArkhamDbRemoteDeckSchema = z.object({
  date_creation: z.nullish(z.string()),
  date_update: z.nullish(z.string()),
  description_md: z.nullish(z.string()),
  exile_string: z.nullish(z.string()),
  id: z.number(),
  ignoreDeckLimitSlots: SafeSlotsSchema,
  investigator_code: z.string(),
  investigator_name: z.nullish(z.string()),
  meta: z.string(),
  name: z.string(),
  problem: z.nullish(z.union([DeckProblemSchema, z.string()])),
  sideSlots: SafeSlotsSchema,
  slots: SafeRequiredSlotsSchema,
  taboo: z.nullish(z.number()),
  taboo_id: z.nullish(z.number()),
  tags: z.nullish(z.string()),
  user_id: z.nullish(z.number()),
  version: z.string(),
  xp: z.nullish(z.number()),
  xp_adjustment: z.nullish(z.number()),
  xp_spent: z.nullish(z.number()),
  previous_deck: z.nullish(z.number()),
  next_deck: z.nullish(z.number()),
});

export type ArkhamDbRemoteDeck = z.infer<typeof ArkhamDbRemoteDeckSchema>;

export const ArkhamDbRemoteDecksSchema = z.array(ArkhamDbRemoteDeckSchema);

export const ArkhamDbOperationResponseSchema = z.object({
  msg: z.union([z.string(), z.number()]),
  success: z.boolean(),
});

export const ArkhamDbOperationFailureSchema = z.object({
  msg: z.nullish(z.union([z.string(), z.number()])),
  success: z.literal(false),
});

export const ArkhamDbSuccessResponseSchema = z.object({
  msg: z.nullish(z.union([z.string(), z.number()])),
  success: z.boolean(),
});
