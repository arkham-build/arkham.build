import assert from "node:assert";
import { test as base } from "vitest";
import { appFactory } from "../app.ts";
import type { Database } from "../db/db.ts";
import type { EnqueueOptions, JobDispatcher } from "../jobs/dispatcher.ts";
import type { DeliverEmailJobData } from "../jobs/job-types.ts";
import { createSession } from "../lib/auth/sessions.ts";
import { type Config, configFromEnv } from "../lib/config.ts";
import { MockMailer } from "./mocks/email.ts";
import { TEST_ACCOUNT } from "./test-account.ts";
import {
  getFileDatabase,
  getFileDatabaseConfig,
  resetFileDatabase,
} from "./test-database.ts";

async function createAuthenticatedSessionCookie(db: Database, config: Config) {
  const account = await db
    .selectFrom("account")
    .select("id")
    .where("name", "=", TEST_ACCOUNT.name)
    .executeTakeFirst();

  assert(account, "Seeded test account not found.");

  const session = await createSession(
    db,
    account.id,
    config.SESSION_EXPIRY_HOURS,
  );
  return `${config.SESSION_COOKIE_NAME}=${session.token}`;
}

class TestJobDispatcher implements JobDispatcher {
  private readonly mailer: MockMailer;

  constructor(mailer: MockMailer) {
    this.mailer = mailer;
  }

  enqueueCleanupOAuthCredentials() {
    return Promise.resolve(true);
  }

  enqueueEmail(data: DeliverEmailJobData, _options?: EnqueueOptions) {
    return this.mailer.send(data.to, data.subject, data.text);
  }

  async enqueueIngestArkhamDbDecklists() {}
  async enqueueIngestJsonData() {}
  async enqueuePurgeCloudflareCache() {}
}

async function getDependencies() {
  const { server, database } = getFileDatabaseConfig();

  const config = configFromEnv({
    ARKHAMDB_BASE_URL: "https://arkhamdb.com",
    ARKHAMDB_OAUTH_CLIENT_ID: "test-client-id",
    ARKHAMDB_OAUTH_CLIENT_SECRET: "test-client-secret",
    ARKHAMDB_OAUTH_REDIRECT_URI: "http://localhost:3001/auth/callback",
    FRONTEND_URL: "http://localhost:3000",
    LEGACY_API_BASE_URL: "http://localhost:8787",
    POSTGRES_DB: database,
    POSTGRES_HOST: server.host,
    POSTGRES_PASSWORD: server.password,
    POSTGRES_PORT: server.port,
    POSTGRES_USER: server.user,
    FROM_EMAIL: "test@example.com",
    SESSION_SECRET: "test-session-secret-at-least-32-characters-long",
    SMTP_HOST: "localhost",
    SMTP_PORT: 1025,
    SMTP_USER: "",
    SMTP_PASS: "",
  });

  const db = getFileDatabase();

  const mailer = new MockMailer();
  const dispatcher = new TestJobDispatcher(mailer);
  const app = appFactory(config, db, dispatcher);

  const sessionCookie = await createAuthenticatedSessionCookie(db, config);
  return { app, config, db, dispatcher, mailer, sessionCookie };
}

export const test = base.extend<{
  dependencies: Awaited<ReturnType<typeof getDependencies>>;
}>({
  // oxlint-disable-next-line no-empty-pattern -- vitest expects a destructure here
  dependencies: async ({}, use) => {
    const dependencies = await getDependencies();
    await use(dependencies);
    await dependencies.db.destroy();
    await resetFileDatabase();
  },
});
