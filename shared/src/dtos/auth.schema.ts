import * as z from "zod/mini";
import { AccountPermissionsSchema } from "../schemas/account-permissions.schema.ts";
import { DeckSchema } from "../schemas/deck.schema.ts";
import {
  CardTagsStateSchema,
  CardTagsSyncResponseSchema,
} from "./card-tags.schema.ts";
import {
  FolderSyncResponseSchema,
  FolderSyncStateSchema,
} from "./folder-sync.schema.ts";
import {
  SettingsRequestSchema,
  SettingsResponseSchema,
} from "./settings.schema.ts";

// alphanumeric characters, underscore, and hyphen only
export const PATTERN_VALID_USERNAME = "^[a-zA-Z0-9_\\-]+$";
const PASSWORD_MAX_LENGTH = 255;

const CanonicalEmailSchema = z.pipe(
  z.pipe(z.string().check(z.trim()), z.email().check(z.maxLength(255))),
  z.transform((email) => email.toLowerCase()),
);

export const SignupRequestSchema = z.object({
  email: CanonicalEmailSchema,
  password: z.string().check(z.minLength(8), z.maxLength(PASSWORD_MAX_LENGTH)),
  captchaToken: z.optional(z.string().check(z.minLength(1), z.maxLength(2048))),
});

export const PATTERN_VALID_PASSWORD = ".{8,255}";

export type SignupRequest = z.infer<typeof SignupRequestSchema>;

export const LoginRequestSchema = z.object({
  email: CanonicalEmailSchema,
  password: z.string().check(z.maxLength(PASSWORD_MAX_LENGTH)),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const CreateEmailIdentityRequestSchema = z.object({
  email: CanonicalEmailSchema,
  password: z.string().check(z.minLength(8), z.maxLength(PASSWORD_MAX_LENGTH)),
});

export type CreateEmailIdentityRequest = z.infer<
  typeof CreateEmailIdentityRequestSchema
>;

export const UpdateCredentialsRequestSchema = z
  .object({
    currentPassword: z
      .string()
      .check(z.minLength(1), z.maxLength(PASSWORD_MAX_LENGTH)),
    newEmail: z.nullish(CanonicalEmailSchema),
    newPassword: z.nullish(
      z.string().check(z.minLength(8), z.maxLength(PASSWORD_MAX_LENGTH)),
    ),
  })
  .check(
    z.refine((value) => value.newEmail != null || value.newPassword != null, {
      error: "At least one credential change is required",
    }),
  );

export type UpdateCredentialsRequest = z.infer<
  typeof UpdateCredentialsRequestSchema
>;

export const ForgotPasswordRequestSchema = z.object({
  emailOrUsername: z.pipe(
    z.string().check(z.trim(), z.minLength(1), z.maxLength(255)),
    z.transform((value) => (value.includes("@") ? value.toLowerCase() : value)),
  ),
});

export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;

export const EmailIdentitySchema = z.object({
  provider: z.literal("email"),
  email: z.nullable(z.email().check(z.maxLength(255))),
  pendingEmail: z.nullable(z.email().check(z.maxLength(255))),
  verified: z.boolean(),
});

export const ArkhamDbIdentityStateSchema = z.object({
  lastError: z.nullish(z.string()),
  lastSyncedAt: z.nullish(z.string()),
  status: z.enum(["healthy", "unhealthy"]),
  username: z.nullish(z.string()),
});

export const ArkhamDBIdentitySchema = z.object({
  provider: z.literal("arkhamdb"),
  providerUserId: z.string(),
  canDisconnect: z.boolean(),
  details: ArkhamDbIdentityStateSchema,
});

export const OAuthIdentitySchema = z.object({
  provider: z.string().check(z.refine((provider) => provider !== "email")),
  providerUserId: z.string(),
  canDisconnect: z.boolean(),
});

export const IdentitySchema = z.union([
  ArkhamDBIdentitySchema,
  EmailIdentitySchema,
  OAuthIdentitySchema,
]);

export type EmailIdentity = z.infer<typeof EmailIdentitySchema>;
export type Identity = z.infer<typeof IdentitySchema>;
export type ArkhamDbIdentityState = z.infer<typeof ArkhamDbIdentityStateSchema>;
export type ArkhamDBIdentity = z.infer<typeof ArkhamDBIdentitySchema>;

export function isArkhamDBIdentity(
  identity: Identity | undefined,
): identity is ArkhamDBIdentity {
  return identity?.provider === "arkhamdb";
}

export const SessionResponseSchema = z.object({
  account: z.object({
    id: z.uuid(),
    name: z.string().check(z.maxLength(64)),
    permissions: AccountPermissionsSchema,
    profileComplete: z.boolean(),
  }),
  identities: z.array(IdentitySchema),
});

export type SessionResponse = z.infer<typeof SessionResponseSchema>;

export const ResetPasswordRequestSchema = z.object({
  token: z.string(),
  password: z.string().check(z.minLength(8), z.maxLength(PASSWORD_MAX_LENGTH)),
});

export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;

export const VerifyEmailRequestSchema = z.object({
  token: z.string(),
});

export type VerifyEmailRequest = z.infer<typeof VerifyEmailRequestSchema>;

export const ResendVerificationRequestSchema = z.object({
  email: CanonicalEmailSchema,
});

export type ResendVerificationRequest = z.infer<
  typeof ResendVerificationRequestSchema
>;

export const CompleteProfileRequestSchema = z.object({
  username: z
    .string()
    .check(
      z.minLength(3),
      z.maxLength(64),
      z.regex(new RegExp(PATTERN_VALID_USERNAME)),
    ),
  uploads: z.optional(
    z.object({
      cardTags: z.optional(CardTagsStateSchema),
      decks: z.optional(z.array(DeckSchema)),
      folders: z.optional(FolderSyncStateSchema),
      settings: z.optional(
        z.omit(SettingsRequestSchema, {
          expectedRevision: true,
        }),
      ),
    }),
  ),
});

export type CompleteProfileRequest = z.infer<
  typeof CompleteProfileRequestSchema
>;

export const CompleteProfileResponseSchema = z.object({
  uploads: z.optional(
    z.object({
      cardTags: z.optional(CardTagsSyncResponseSchema),
      deckIdMap: z.optional(z.record(z.string(), z.string())),
      decks: z.optional(z.array(DeckSchema)),
      folders: z.optional(FolderSyncResponseSchema),
      settings: z.optional(SettingsResponseSchema),
    }),
  ),
});

export type CompleteProfileResponse = z.infer<
  typeof CompleteProfileResponseSchema
>;
