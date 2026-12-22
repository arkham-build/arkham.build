import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "kysely";
import type { TestProject } from "vitest/node";
import { applySqlFiles } from "../db/db.helpers.ts";
import { getDatabase } from "../db/db.ts";
import { seedTestAccount } from "./test-account.ts";
import { databaseUri, type PostgresServer } from "./test-database.ts";

const TEMPLATE_DATABASE = "test_template";

export default async function setup(project: TestProject) {
  const container = await new PostgreSqlContainer("postgres:18-alpine")
    .withCommand([
      "postgres",
      "-c",
      "fsync=off",
      "-c",
      "synchronous_commit=off",
      "-c",
      "full_page_writes=off",
    ])
    .start();

  const server: PostgresServer = {
    host: container.getHost(),
    port: container.getPort(),
    user: container.getUsername(),
    password: container.getPassword(),
    adminDatabase: container.getDatabase(),
    templateDatabase: TEMPLATE_DATABASE,
  };

  const admin = getDatabase(databaseUri(server, server.adminDatabase));
  await sql`CREATE DATABASE ${sql.id(TEMPLATE_DATABASE)}`.execute(admin);

  const template = getDatabase(databaseUri(server, TEMPLATE_DATABASE));
  await template.transaction().execute(async (tx) => {
    await applySqlFiles(tx, "../db/migrations");
    await applySqlFiles(tx, "../tests/seeds");
    await seedTestAccount(tx);
  });
  await template.destroy();

  await sql`ALTER DATABASE ${sql.id(TEMPLATE_DATABASE)} WITH IS_TEMPLATE true ALLOW_CONNECTIONS false`.execute(
    admin,
  );
  await admin.destroy();

  project.provide("postgres", server);

  return async () => {
    await container.stop();
  };
}
