import type { Insertable, Updateable } from "kysely";
import type { Database } from "../../db/db.ts";
import type { SpotlightItem } from "../../db/schema.types.ts";

export function listActiveSpotlightItems(db: Database) {
  const now = new Date();

  return db
    .selectFrom("spotlight_item")
    .selectAll()
    .where("starts_at", "<=", now)
    .where((eb) => eb.or([eb("ends_at", "is", null), eb("ends_at", ">", now)]))
    .orderBy("placement")
    .orderBy("position")
    .orderBy("created_at", "desc")
    .execute();
}

export function listSpotlightItems(db: Database) {
  return db
    .selectFrom("spotlight_item")
    .selectAll()
    .orderBy("starts_at", "desc")
    .execute();
}

export function createSpotlightItem(
  db: Database,
  values: Insertable<SpotlightItem>,
) {
  return db
    .insertInto("spotlight_item")
    .values(values)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export function updateSpotlightItem(
  db: Database,
  id: string,
  values: Updateable<SpotlightItem>,
) {
  return db
    .updateTable("spotlight_item")
    .set(values)
    .where("id", "=", id)
    .returningAll()
    .executeTakeFirst();
}

export async function deleteSpotlightItem(db: Database, id: string) {
  const result = await db
    .deleteFrom("spotlight_item")
    .where("id", "=", id)
    .executeTakeFirst();

  return result.numDeletedRows > 0n;
}
