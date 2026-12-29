import * as z from "zod/mini";
import {
  DeckIdSchema,
  DeckSchema,
  DeckVersionSchema,
} from "../schemas/deck.schema.ts";

export const SyncedDeckProviderSchema = z.enum(["account", "arkhamdb"]);
export type SyncedDeckProvider = z.infer<typeof SyncedDeckProviderSchema>;

export const DeckSyncTargetSchema = z.object({
  provider: SyncedDeckProviderSchema,
  id: DeckIdSchema,
});
export type DeckSyncTarget = z.infer<typeof DeckSyncTargetSchema>;

export const DeckMutablePayloadSchema = z.omit(DeckSchema, {
  date_creation: true,
  date_update: true,
  id: true,
  next_deck: true,
  previous_deck: true,
  source: true,
  user_id: true,
  version: true,
});
export type DeckMutablePayload = z.infer<typeof DeckMutablePayloadSchema>;

export const DeckWritePayloadSchema = z.omit(DeckSchema, {
  date_creation: true,
  date_update: true,
  source: true,
  user_id: true,
});
export type DeckWritePayload = z.infer<typeof DeckWritePayloadSchema>;

export const DeckManifestItemSchema = z.extend(DeckSyncTargetSchema, {
  version: DeckVersionSchema,
  updatedAt: z.string(),
});
export type DeckManifestItem = z.infer<typeof DeckManifestItemSchema>;

const DeckManifestProviderStateSchema = z.object({
  available: z.boolean(),
});

export const DeckManifestResponseSchema = z.object({
  version: z.string(),
  decks: z.array(DeckManifestItemSchema),
  arkhamdbSyncToken: z.nullish(z.string()),
  providers: z.object({
    account: DeckManifestProviderStateSchema,
    arkhamdb: DeckManifestProviderStateSchema,
  }),
});
export type DeckManifestResponse = z.infer<typeof DeckManifestResponseSchema>;

export const DECK_BATCH_TARGET_LIMIT = 250;

export const DeckBatchRequestSchema = z.object({
  targets: z
    .array(DeckSyncTargetSchema)
    .check(z.maxLength(DECK_BATCH_TARGET_LIMIT)),
  arkhamdbSyncToken: z.nullish(z.string()),
});
export type DeckBatchRequest = z.infer<typeof DeckBatchRequestSchema>;

export const DeckUpdateRequestSchema = z.extend(DeckWritePayloadSchema, {
  expectedVersion: DeckVersionSchema,
  source: SyncedDeckProviderSchema,
});
export type DeckUpdateRequest = z.infer<typeof DeckUpdateRequestSchema>;

export const DeckDeleteRequestSchema = z.object({
  all: z.optional(z.boolean()),
  expectedVersion: DeckVersionSchema,
  provider: SyncedDeckProviderSchema,
});
export type DeckDeleteRequest = z.infer<typeof DeckDeleteRequestSchema>;

export const DeckUpgradeRequestSchema = z.object({
  deck: DeckSchema,
  expectedVersion: DeckVersionSchema,
  provider: SyncedDeckProviderSchema,
});
export type DeckUpgradeRequest = z.infer<typeof DeckUpgradeRequestSchema>;

export const DeckBatchResponseSchema = z.array(DeckSchema);

export const DeckUploadBatchRequestSchema = z.object({
  decks: z.array(DeckSchema),
});
export type DeckUploadBatchRequest = z.infer<
  typeof DeckUploadBatchRequestSchema
>;

export const DeckConflictResponseSchema = z.object({
  remoteDeck: z.nullish(DeckSchema),
  remoteVersion: z.nullable(z.string()),
});
export type DeckConflictResponse = z.infer<typeof DeckConflictResponseSchema>;
