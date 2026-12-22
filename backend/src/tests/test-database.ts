import { randomUUID } from "node:crypto";
import { sql } from "kysely";
import { inject } from "vitest";
import { type Database, getDatabase } from "../db/db.ts";

export type PostgresServer = {
  host: string;
  port: number;
  user: string;
  password: string;
  adminDatabase: string;
  templateDatabase: string;
};

declare module "vitest" {
  export interface ProvidedContext {
    postgres: PostgresServer;
  }
}

const fileDatabase = `test_${randomUUID().replaceAll("-", "")}`;

export function databaseUri(server: PostgresServer, database: string) {
  const user = encodeURIComponent(server.user);
  const password = encodeURIComponent(server.password);
  return `postgres://${user}:${password}@${server.host}:${server.port}/${database}`;
}

export function getFileDatabaseConfig() {
  return { server: inject("postgres"), database: fileDatabase };
}

export function getFileDatabase() {
  return getDatabase(databaseUri(inject("postgres"), fileDatabase));
}

export async function createFileDatabase() {
  await withAdminDatabase(async (admin, server) => {
    await sql`CREATE DATABASE ${sql.id(fileDatabase)} TEMPLATE ${sql.id(server.templateDatabase)}`.execute(
      admin,
    );
  });
}

export async function resetFileDatabase() {
  await dropFileDatabase();
  await createFileDatabase();
}

export async function dropFileDatabase() {
  await withAdminDatabase(async (admin) => {
    await sql`DROP DATABASE IF EXISTS ${sql.id(fileDatabase)} WITH (FORCE)`.execute(
      admin,
    );
  });
}

async function withAdminDatabase(
  fn: (admin: Database, server: PostgresServer) => Promise<void>,
) {
  const server = inject("postgres");
  const admin = getDatabase(databaseUri(server, server.adminDatabase));

  try {
    await fn(admin, server);
  } finally {
    await admin.destroy();
  }
}
