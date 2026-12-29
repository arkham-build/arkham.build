import * as z from "zod/mini";

export const OAuthErrorCodeSchema = z.enum([
  "invalid_request",
  "invalid_client",
  "invalid_grant",
  "invalid_scope",
  "unauthorized_client",
  "unsupported_grant_type",
  "unsupported_response_type",
]);

export const OAuthErrorResponseSchema = z.strictObject({
  error: OAuthErrorCodeSchema,
  error_description: z.string(),
});

export const OAuthAuthorizationQuerySchema = z.object({
  response_type: z
    .optional(z.string())
    .register(z.globalRegistry, { examples: ["code"] }),
  client_id: z.optional(z.string()).register(z.globalRegistry, {
    examples: ["019c1234-5678-7000-8000-000000000000"],
  }),
  redirect_uri: z.optional(z.string()).register(z.globalRegistry, {
    examples: ["https://example.com/oauth/callback"],
  }),
  scope: z.optional(z.string()).register(z.globalRegistry, {
    examples: ["profile:read decks:read"],
  }),
  state: z
    .optional(z.string())
    .register(z.globalRegistry, { examples: ["opaque-client-state"] }),
  code_challenge: z.optional(z.string()).register(z.globalRegistry, {
    description: "Optional PKCE S256 code challenge",
    examples: ["E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"],
    minLength: 43,
    maxLength: 43,
    pattern: "^[A-Za-z0-9_-]{43}$",
  }),
  code_challenge_method: z.optional(z.string()).register(z.globalRegistry, {
    description: "PKCE code challenge method; only S256 is supported",
    enum: ["S256"],
    examples: ["S256"],
  }),
});

const OAuthClientIdSchema = z.uuid().register(z.globalRegistry, {
  description: "Confidential OAuth client identifier",
  examples: ["019c1234-5678-7000-8000-000000000000"],
});

const OAuthClientSecretSchema = z
  .string()
  .check(z.minLength(1))
  .register(z.globalRegistry, {
    description: "Confidential OAuth client secret",
    examples: ["ab_cs_..."],
  });

const OAuthClientIdFormFieldSchema = z.optional(OAuthClientIdSchema);
const OAuthClientSecretFormFieldSchema = z.optional(OAuthClientSecretSchema);

export const OAuthTokenFormSchema = z.strictObject({
  grant_type: z.optional(z.string()).register(z.globalRegistry, {
    examples: ["authorization_code"],
  }),
  client_id: OAuthClientIdFormFieldSchema,
  client_secret: OAuthClientSecretFormFieldSchema,
  code: z
    .optional(z.string())
    .register(z.globalRegistry, { examples: ["ab_code_..."] }),
  redirect_uri: z.optional(z.string()).register(z.globalRegistry, {
    examples: ["https://example.com/oauth/callback"],
  }),
  code_verifier: z.optional(z.string()).register(z.globalRegistry, {
    description: "PKCE verifier for an authorization code bound to PKCE",
    examples: ["dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"],
    minLength: 43,
    maxLength: 128,
    pattern: "^[A-Za-z0-9._~-]{43,128}$",
  }),
  refresh_token: z
    .optional(z.string())
    .register(z.globalRegistry, { examples: ["ab_rt_..."] }),
  scope: z.optional(z.string()),
});

export const OAuthAuthorizationCodeTokenRequestSchema = z.strictObject({
  grant_type: z.literal("authorization_code"),
  client_id: OAuthClientIdSchema,
  client_secret: OAuthClientSecretSchema,
  code: z
    .string()
    .check(z.minLength(1))
    .register(z.globalRegistry, { examples: ["ab_code_..."] }),
  redirect_uri: z
    .string()
    .check(z.minLength(1))
    .register(z.globalRegistry, {
      description: "Exact redirect URI supplied to the authorization endpoint",
      examples: ["https://example.com/oauth/callback"],
    }),
  code_verifier: z.optional(z.string()).register(z.globalRegistry, {
    description: "PKCE verifier for an authorization code bound to PKCE",
    examples: ["dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"],
    minLength: 43,
    maxLength: 128,
    pattern: "^[A-Za-z0-9._~-]{43,128}$",
  }),
});

export const OAuthRefreshTokenRequestSchema = z.strictObject({
  grant_type: z.literal("refresh_token"),
  client_id: OAuthClientIdSchema,
  client_secret: OAuthClientSecretSchema,
  refresh_token: z
    .string()
    .check(z.minLength(1))
    .register(z.globalRegistry, { examples: ["ab_rt_..."] }),
});

export const OAuthTokenResponseSchema = z.strictObject({
  token_type: z.literal("Bearer"),
  access_token: z.string().check(z.startsWith("ab_at_")),
  expires_in: z.literal(3600),
  refresh_token: z.string().check(z.startsWith("ab_rt_")),
  scope: z.string(),
});

export const OAuthRevocationFormSchema = z.strictObject({
  client_id: OAuthClientIdFormFieldSchema,
  client_secret: OAuthClientSecretFormFieldSchema,
  token: z
    .optional(z.string())
    .register(z.globalRegistry, { examples: ["ab_rt_..."] }),
  token_type_hint: z.optional(z.string()).register(z.globalRegistry, {
    examples: ["refresh_token"],
  }),
});

export const OAuthRevocationRequestSchema = z.strictObject({
  client_id: OAuthClientIdSchema,
  client_secret: OAuthClientSecretSchema,
  token: z
    .string()
    .check(z.minLength(1))
    .register(z.globalRegistry, { examples: ["ab_rt_..."] }),
  token_type_hint: z
    .optional(z.string().check(z.minLength(1), z.maxLength(64)))
    .register(z.globalRegistry, {
      description: "Optional access_token or refresh_token lookup hint",
      examples: ["refresh_token"],
    }),
});
