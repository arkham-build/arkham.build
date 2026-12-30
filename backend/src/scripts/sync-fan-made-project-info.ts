import assert from "node:assert/strict";
import { FanMadeProjectInfoSchema } from "@arkham-build/shared";
import { sql } from "kysely";
import * as z from "zod/mini";
import { connectionString, getDatabase } from "../db/db.ts";
import { configFromEnv } from "../lib/config.ts";
import { log } from "../lib/logger.ts";

const DEFAULT_SOURCE_URL = "https://api.arkham.build";

const SourceResponseSchema = z.object({
  data: z.array(
    z.extend(z.omit(FanMadeProjectInfoSchema, { created_at: true }), {
      created_at: z.optional(z.iso.datetime()),
    }),
  ),
});

const config = configFromEnv();
assert(
  config.NODE_ENV !== "production",
  "Refusing to sync fan-made project info into a production database.",
);

const sourceUrl = process.env["FAN_MADE_SYNC_SOURCE_URL"] ?? DEFAULT_SOURCE_URL;
const res = await fetch(new URL("/v2/public/fan-made-project-info", sourceUrl));
assert(res.ok, `Failed to fetch fan-made project info: HTTP ${res.status}`);

const { data: projects } = SourceResponseSchema.parse(await res.json());
const db = getDatabase(connectionString(config));

try {
  await db.transaction().execute(async (trx) => {
    for (const project of projects) {
      const meta = JSON.stringify(project.meta);
      const dateUpdated = project.meta.date_updated ?? null;

      await trx
        .insertInto("fan_made_project_info")
        .values({
          id: project.id,
          bucket_path: project.bucket_path,
          meta,
          created_at: sql`coalesce(
            ${project.created_at ?? null}::timestamptz,
            case
              when ${dateUpdated}::text ~ '(Z|[+-]\\d{2}:?\\d{2})$'
                then ${dateUpdated}::timestamptz
              else ${dateUpdated}::timestamp at time zone 'UTC'
            end,
            now()
          )`,
        })
        .onConflict((oc) =>
          oc.column("id").doUpdateSet({
            bucket_path: (eb) => eb.ref("excluded.bucket_path"),
            meta: (eb) => eb.ref("excluded.meta"),
            created_at: (eb) => eb.ref("excluded.created_at"),
          }),
        )
        .execute();
    }

    const ids = projects.map((project) => project.id);

    await trx
      .deleteFrom("fan_made_project_info")
      .$if(ids.length > 0, (qb) => qb.where("id", "not in", ids))
      .execute();
  });

  log("info", "Synced fan-made project info", {
    count: projects.length,
    sourceUrl,
  });
} finally {
  await db.destroy();
}
