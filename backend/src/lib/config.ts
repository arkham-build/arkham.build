import * as z from "zod/mini";

const repoRefSchema = z.pipe(z.string(), z.transform(parseRepoRef));

export const configSchema = z.object({
  ARKHAMDB_BASE_URL: z.url(),
  ARKHAMDB_OAUTH_CLIENT_ID: z.string(),
  ARKHAMDB_OAUTH_CLIENT_SECRET: z.string(),
  ARKHAMDB_OAUTH_REDIRECT_URI: z.url(),
  ADMIN_API_KEY: z.string(),
  ENABLE_JOB_SCHEDULES: booleanString(true),
  INGEST_JSON_DATA_REPO: repoRefSchema,
  INGEST_METADATA_REPO: repoRefSchema,
  INGEST_TABOO_DATA_REPO: repoRefSchema,
  INGEST_URL_ARKHAMDB_DECKLISTS: z.string(),
  CORS_ORIGINS: z.string(),
  FROM_EMAIL: z.email(),
  FROM_NAME: z._default(z.string().check(z.minLength(1)), "arkham.build"),
  FRONTEND_URL: z.url(),
  LEGACY_API_BASE_URL: z.url(),
  METADATA_LOCALES: z._default(
    z.pipe(
      z.transform((s: string | undefined) =>
        (s ?? "").split(",").map((s) => s.trim()),
      ),
      z.array(z.string()),
    ),
    ["en"],
  ),
  NODE_ENV: z._default(
    z.enum(["development", "production", "test"]),
    "development",
  ),
  PORT: z.coerce.number().check(z.minimum(1), z.maximum(65535)),
  POSTGRES_DB: z.string(),
  POSTGRES_HOST: z.string(),
  POSTGRES_PASSWORD: z.string(),
  POSTGRES_PORT: z._default(
    z.pipe(z.coerce.number(), z.int().check(z.minimum(1), z.maximum(65535))),
    5432,
  ),
  POSTGRES_USER: z.string(),
  SESSION_COOKIE_NAME: z._default(z.string(), "arkham-build-session"),
  SESSION_EXPIRY_HOURS: z._default(
    z.pipe(z.coerce.number(), z.int().check(z.positive())),
    720,
  ),
  SESSION_SECRET: z.string().check(z.minLength(32)),
  SCANS_ACCESS_KEY_ID: z.string().check(z.trim(), z.minLength(1)),
  SCANS_BUCKET: z.string().check(z.trim(), z.minLength(1)),
  SCANS_ENDPOINT: z.url(),
  SCANS_SECRET_ACCESS_KEY: z.string().check(z.trim(), z.minLength(1)),
  VERIFICATION_TOKEN_EXPIRY_HOURS: z._default(
    z.pipe(z.coerce.number(), z.int().check(z.positive())),
    24,
  ),
  PASSWORD_RESET_TOKEN_EXPIRY_HOURS: z._default(
    z.pipe(z.coerce.number(), z.int().check(z.positive())),
    1,
  ),
  TURNSTILE_SECRET_KEY: z.pipe(
    z.optional(z.string()),
    z.transform((value) => value?.trim() || undefined),
  ),
  SMTP_HOST: z.string(),
  SMTP_PORT: z._default(
    z.pipe(z.coerce.number(), z.int().check(z.minimum(1), z.maximum(65535))),
    587,
  ),
  SMTP_SECURE: z.pipe(
    z._default(z.enum(["true", "false"]), "false"),
    z.transform((v) => v === "true"),
  ),
  SMTP_USER: z.string(),
  SMTP_PASS: z.string(),
});

export type Config = z.infer<typeof configSchema>;
export type RepoRef = z.infer<typeof repoRefSchema>;

export function configFromEnv(
  overrides?: Record<string, string | number>,
): Config {
  const config = configSchema.parse({ ...process.env, ...overrides });
  return config;
}

function booleanString(defaultValue: boolean) {
  return z.pipe(
    z._default(z.enum(["true", "false"]), defaultValue ? "true" : "false"),
    z.transform((value) => value === "true"),
  );
}

function parseRepoRef(value: string) {
  const separatorIndex = value.lastIndexOf("@");

  if (separatorIndex === -1 || separatorIndex === value.length - 1) {
    throw new Error(`Invalid repo ref: ${value}`);
  }

  return {
    repo: value.slice(0, separatorIndex),
    branch: value.slice(separatorIndex + 1),
  };
}
