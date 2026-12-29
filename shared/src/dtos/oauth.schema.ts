import * as z from "zod/mini";

export const OAUTH_SCOPES = [
  "profile:read",
  "decks:read",
  "decks:write",
  "decks:delete",
] as const;

export const OAuthScopeSchema = z.enum(OAUTH_SCOPES);
export type OAuthScope = z.infer<typeof OAuthScopeSchema>;

export const OAuthAuthorizationRequestTokenSchema = z
  .string()
  .check(z.regex(/^ab_ar_[A-Za-z0-9_-]{43}$/));
export type OAuthAuthorizationRequestToken = z.infer<
  typeof OAuthAuthorizationRequestTokenSchema
>;

export const OAuthConsentDetailsResponseSchema = z.strictObject({
  client: z.strictObject({
    id: z.uuid(),
    name: z.string(),
  }),
  scopes: z.array(OAuthScopeSchema),
  expiresAt: z.iso.datetime(),
});
export type OAuthConsentDetailsResponse = z.infer<
  typeof OAuthConsentDetailsResponseSchema
>;

export const OAuthGrantSchema = z.strictObject({
  client: z.strictObject({
    id: z.uuid(),
    name: z.string(),
    status: z.enum(["active", "disabled"]),
  }),
  scopes: z.array(OAuthScopeSchema),
  grantedAt: z.iso.datetime(),
  lastAuthorizedAt: z.iso.datetime(),
});
export type OAuthGrant = z.infer<typeof OAuthGrantSchema>;

export const OAuthGrantListResponseSchema = z.strictObject({
  grants: z.array(OAuthGrantSchema),
});
export type OAuthGrantListResponse = z.infer<
  typeof OAuthGrantListResponseSchema
>;
