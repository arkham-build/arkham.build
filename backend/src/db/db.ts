import { Kysely, PostgresDialect } from "kysely";
import { Pool } from "pg";
import type { Config } from "../lib/config.ts";
import { log } from "../lib/logger.ts";
import type { DB } from "./schema.types.ts";

export type Database = Kysely<DB>;

export function connectionString(config: Config) {
  return `postgres://${config.POSTGRES_USER}:${config.POSTGRES_PASSWORD}@${config.POSTGRES_HOST}:${config.POSTGRES_PORT}/${config.POSTGRES_DB}?sslmode=disable`;
}

export function getDatabase(connectionString: string): Database {
  const pool = new Pool({ connectionString });

  pool.on("error", (error) => {
    log("error", "Idle database client error", { error: error.message });
  });

  return new Kysely<DB>({ dialect: new PostgresDialect({ pool }) });
}
