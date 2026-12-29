import {
  DECK_ID_MAX_LENGTH,
  DECK_BATCH_TARGET_LIMIT,
  DeckMutablePayloadSchema,
  DeckSchema,
} from "@arkham-build/shared";
import * as z from "zod/mini";

export const OAuthUserErrorSchema = z.strictObject({
  error: z.enum([
    "invalid_token",
    "insufficient_scope",
    "account_banned",
    "invalid_request",
    "not_found",
    "conflict",
    "upstream_unavailable",
  ]),
  message: z.string(),
});

export const OAuthProfileResponseSchema = z.strictObject({
  id: z.uuid().register(z.globalRegistry, {
    description: "Stable arkham.build account ID",
  }),
  username: z.string(),
});

export const OAuthDeckSourceSchema = z
  .enum(["account", "arkhamdb"])
  .register(z.globalRegistry, {
    description:
      "Deck provider. Account IDs are strings; ArkhamDB IDs are positive integers in JSON request bodies.",
  });
export type OAuthDeckSource = z.infer<typeof OAuthDeckSourceSchema>;

export const OAuthDeckSchema = z
  .strictObject(DeckSchema.shape)
  .register(z.globalRegistry, {
    description: "Full external deck representation.",
  });

export const OAuthDeckWriteSchema = z
  .object(DeckMutablePayloadSchema.shape)
  .register(z.globalRegistry, {
    description:
      "Mutable deck content. Additional properties, including server-owned fields, are ignored.",
  });
export type OAuthDeckWrite = z.infer<typeof OAuthDeckWriteSchema>;

const OAuthAccountDeckTargetSchema = z.strictObject({
  source: z.literal("account"),
  id: z.string().check(z.minLength(1), z.maxLength(DECK_ID_MAX_LENGTH)),
});

const OAuthArkhamDbDeckTargetSchema = z.strictObject({
  source: z.literal("arkhamdb"),
  id: z.int().check(z.positive()),
});

export const OAuthDeckRouteIdSchema = z.string().register(z.globalRegistry, {
  description:
    "Provider-specific deck ID encoded as a path segment: an account string ID or an ArkhamDB positive integer.",
  examples: ["a148f775-4eeb-4c13-9340-60f6b8527512", "12345"],
});

export const OAuthArkhamDbDeckRouteIdSchema = z
  .string()
  .check(z.regex(/^[1-9][0-9]*$/));

export const OAuthDeckTargetSchema = z.discriminatedUnion("source", [
  OAuthAccountDeckTargetSchema,
  OAuthArkhamDbDeckTargetSchema,
]);
export type OAuthDeckTarget = z.infer<typeof OAuthDeckTargetSchema>;

export const OAuthDeckManifestQuerySchema = z.strictObject({
  source: z.optional(OAuthDeckSourceSchema),
});

export const OAuthDeckManifestItemSchema = z.discriminatedUnion("source", [
  z.extend(OAuthAccountDeckTargetSchema, {
    updatedAt: z.string(),
    version: z.string(),
  }),
  z.extend(OAuthArkhamDbDeckTargetSchema, {
    updatedAt: z.string(),
    version: z.string(),
  }),
]);

const OAuthDeckProviderStateSchema = z.strictObject({
  available: z.boolean(),
});

const OAuthArkhamDbSyncTokenSchema = z
  .nullable(z.uuid())
  .register(z.globalRegistry, {
    description:
      "Opaque token selecting the exact ArkhamDB snapshot returned by the manifest, or null when ArkhamDB was not included or available",
  });

export const OAuthDeckManifestResponseSchema = z.strictObject({
  version: z.string().register(z.globalRegistry, {
    description:
      "Content hash of the current manifest entries, not a monotonic revision. Clear any cached value after local writes, or compare decks directly.",
  }),
  arkhamdbSyncToken: OAuthArkhamDbSyncTokenSchema,
  providers: z.strictObject({
    account: OAuthDeckProviderStateSchema,
    arkhamdb: OAuthDeckProviderStateSchema,
  }),
  decks: z.array(OAuthDeckManifestItemSchema),
});

export const OAuthDeckBatchRequestSchema = z
  .strictObject({
    arkhamdbSyncToken: z.optional(OAuthArkhamDbSyncTokenSchema),
    decks: z
      .array(OAuthDeckTargetSchema)
      .check(z.maxLength(DECK_BATCH_TARGET_LIMIT))
      .register(z.globalRegistry, {
        description: "At most 250 source-and-ID targets",
      }),
  })
  .check(
    z.superRefine((input, context) => {
      if (
        input.arkhamdbSyncToken == null &&
        input.decks.some((deck) => deck.source === "arkhamdb")
      ) {
        context.addIssue({
          code: "custom",
          message: "ArkhamDB batch targets require a manifest sync token",
          path: ["arkhamdbSyncToken"],
        });
      }
    }),
  );

export const OAuthDeckBatchResponseSchema = z.strictObject({
  decks: z.array(OAuthDeckSchema),
});

export const OAuthDeckDeleteQuerySchema = z.strictObject({
  all: z.optional(z.enum(["true", "false"])).register(z.globalRegistry, {
    description:
      "When true, delete the selected deck and its previous history chain",
  }),
});
