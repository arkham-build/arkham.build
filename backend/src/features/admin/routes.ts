import { randomUUID } from "node:crypto";
import {
  type Deck,
  DeckSchema,
  FanMadeProjectInfoSchema,
  SpotlightItemSchema,
} from "@arkham-build/shared";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import * as z from "zod/mini";
import oauthClientAdminRoutes from "./oauth-clients/routes.ts";
import { findAccountByUsername } from "../../lib/auth/accounts.ts";
import { isExclusionViolation } from "../../lib/db-errors.ts";
import {
  ACCOUNT_PROVIDER_TYPE,
  mapDeckWriteDtoToInsert,
} from "../../lib/deck-mapping.ts";
import type { HonoEnv } from "../../lib/hono-env.ts";
import { zodValidator } from "../../lib/validation.ts";
import {
  createSpotlightItem,
  deleteSpotlightItem,
  listSpotlightItems,
  updateSpotlightItem,
} from "../spotlight/queries.ts";
import { adminKeyMiddleware } from "./admin-key.ts";
import {
  createAccountModerationAction,
  endAccountModerationAction,
  findAccountModerationActionById,
  findAppDataVersions,
  listAccountModerationActionsByAccountId,
  setAccountSettingsFlag,
  upsertFanMadeProjectInfo,
} from "./queries.ts";

const routes = new Hono<HonoEnv>();

routes.get("/up", (c) => c.text("ok"));

routes.get("/version", async (c) => {
  const dataVersions = await findAppDataVersions(c.get("db"));
  if (!dataVersions) throw new Error("could not infer data versions");
  return c.json(dataVersions);
});

routes.route("/oauth", oauthClientAdminRoutes);

routes.post(
  "/fan_made_project_info",
  adminKeyMiddleware,
  zodValidator(
    "json",
    z.omit(FanMadeProjectInfoSchema, { created_at: true, id: true }),
  ),
  async (c) => {
    const body = c.req.valid("json");

    await upsertFanMadeProjectInfo(c.get("db"), body);

    c.status(201);
    return c.body(null);
  },
);

const SpotlightItemWriteSchema = z.omit(SpotlightItemSchema, {
  created_at: true,
  id: true,
});

const { shape } = SpotlightItemSchema;

const CreateSpotlightItemRequestSchema = z.extend(SpotlightItemWriteSchema, {
  ends_at: z._default(shape.ends_at, null),
  image_alt: z._default(shape.image_alt, null),
  image_layout: z._default(shape.image_layout, "side"),
  image_url: z._default(shape.image_url, null),
  position: z._default(shape.position, 0),
  starts_at: z._default(shape.starts_at, () => new Date().toISOString()),
  subtitle: z._default(shape.subtitle, null),
});

routes.get("/spotlight_items", adminKeyMiddleware, async (c) => {
  return c.json({ data: await listSpotlightItems(c.get("db")) });
});

routes.post(
  "/spotlight_items",
  adminKeyMiddleware,
  zodValidator("json", CreateSpotlightItemRequestSchema),
  async (c) => {
    const item = await createSpotlightItem(c.get("db"), c.req.valid("json"));

    c.status(201);
    return c.json(item);
  },
);

routes.patch(
  "/spotlight_items/:id",
  adminKeyMiddleware,
  zodValidator("json", z.partial(SpotlightItemWriteSchema)),
  async (c) => {
    const item = await updateSpotlightItem(
      c.get("db"),
      c.req.param("id"),
      c.req.valid("json"),
    );

    if (!item) {
      throw new HTTPException(404, { message: "Spotlight item not found" });
    }

    return c.json(item);
  },
);

routes.delete("/spotlight_items/:id", adminKeyMiddleware, async (c) => {
  const deleted = await deleteSpotlightItem(c.get("db"), c.req.param("id"));

  if (!deleted) {
    throw new HTTPException(404, { message: "Spotlight item not found" });
  }

  return c.body(null, 204);
});

const ImportAccountBackupDecksQuerySchema = z.object({
  username: z.string().check(z.minLength(1), z.maxLength(64)),
});

const AccountBackupDecksRequestSchema = z.object({
  version: z.number(),
  data: z.object({
    data: z.object({
      decks: z.record(z.string(), DeckSchema),
    }),
  }),
});

routes.post(
  "/account_backup/restore",
  adminKeyMiddleware,
  zodValidator("query", ImportAccountBackupDecksQuerySchema),
  zodValidator("json", AccountBackupDecksRequestSchema),
  async (c) => {
    const db = c.get("db");
    const { username } = c.req.valid("query");
    const backup = c.req.valid("json");

    const account = await findAccountByUsername(db, username);

    if (!account) {
      throw new HTTPException(404, { message: "Account not found" });
    }

    const decks = uniqueDecks(Object.values(backup.data.data.decks));

    await db.transaction().execute(async (tx) => {
      if (!decks.length) return;

      await tx
        .insertInto("deck")
        .values(decks.map((deck) => toDeckInsert(account.id, deck)))
        .onConflict((oc) => oc.column("id").doNothing())
        .execute();
    });

    c.status(201);
    return c.body(null);
  },
);

const SetAccountSettingsFlagRequestSchema = z.object({
  username: z.string().check(z.minLength(1), z.maxLength(64)),
  flag: z.string().check(z.minLength(1), z.maxLength(128)),
  value: z.boolean(),
});

routes.post(
  "/account_settings/flags",
  adminKeyMiddleware,
  zodValidator("json", SetAccountSettingsFlagRequestSchema),
  async (c) => {
    const db = c.get("db");
    const { flag, username, value } = c.req.valid("json");
    const account = await findAccountByUsername(db, username);

    if (!account) {
      throw new HTTPException(404, { message: "Account not found" });
    }

    const accountSettings = await setAccountSettingsFlag(
      db,
      account.id,
      flag,
      value,
      randomUUID(),
    );

    if (!accountSettings) {
      throw new HTTPException(404, { message: "Account settings not found" });
    }

    return c.json(accountSettings);
  },
);

const AccountModerationActionsQuerySchema = z.object({
  username: z.string().check(z.minLength(1), z.maxLength(64)),
});

routes.get(
  "/account_moderation_actions",
  adminKeyMiddleware,
  zodValidator("query", AccountModerationActionsQuerySchema),
  async (c) => {
    const db = c.get("db");
    const { username } = c.req.valid("query");
    const account = await findAccountByUsername(db, username);

    if (!account) {
      throw new HTTPException(404, { message: "Account not found" });
    }

    return c.json(
      await listAccountModerationActionsByAccountId(db, account.id),
    );
  },
);

const CreateAccountModerationActionRequestSchema = z
  .object({
    username: z.string().check(z.minLength(1), z.maxLength(64)),
    type: z.enum(["warning", "ban"]),
    reason: z.string().check(z.minLength(1)),
    endsAt: z.optional(z.coerce.date()),
    endReason: z.optional(z.string().check(z.minLength(1))),
  })
  .check(
    z.refine(
      (value) =>
        (value.endsAt == null && value.endReason == null) ||
        (value.endsAt != null && value.endReason != null),
      {
        error: "endsAt and endReason must be provided together",
      },
    ),
  );

routes.post(
  "/account_moderation_actions",
  adminKeyMiddleware,
  zodValidator("json", CreateAccountModerationActionRequestSchema),
  async (c) => {
    const db = c.get("db");
    const { endReason, endsAt, reason, type, username } = c.req.valid("json");

    const account = await findAccountByUsername(db, username);

    if (!account) {
      throw new HTTPException(404, { message: "Account not found" });
    }

    try {
      const action = await createAccountModerationAction(
        db,
        account.id,
        type,
        reason,
        endsAt,
        endReason,
      );

      c.status(201);
      return c.json(action);
    } catch (error) {
      if (isExclusionViolation(error)) {
        throw new HTTPException(409, {
          message: "Account already has an active ban",
        });
      }

      throw error;
    }
  },
);

const EndAccountModerationActionRequestSchema = z.object({
  endReason: z.string().check(z.minLength(1)),
});

routes.post(
  "/account_moderation_actions/:id/end",
  adminKeyMiddleware,
  zodValidator("json", EndAccountModerationActionRequestSchema),
  async (c) => {
    const db = c.get("db");
    const id = c.req.param("id");
    const { endReason } = c.req.valid("json");
    const action = await findAccountModerationActionById(db, id);

    if (!action) {
      throw new HTTPException(404, { message: "Moderation action not found" });
    }

    const now = new Date();

    if (action.ends_at != null && action.ends_at <= now) {
      throw new HTTPException(409, {
        message: "Moderation action already ended",
      });
    }

    return c.json(await endAccountModerationAction(db, id, now, endReason));
  },
);

function uniqueDecks(decks: Deck[]) {
  const ids = new Set<string>();
  const result: Deck[] = [];

  for (const deck of decks) {
    const id = String(deck.id);
    if (ids.has(id)) continue;

    ids.add(id);
    result.push(deck);
  }

  return result;
}

function toDeckInsert(accountId: string, deck: Deck) {
  const {
    date_creation,
    date_update,
    id,
    source: _,
    user_id: __,
    version,
    ...deckPayload
  } = deck;

  return {
    ...mapDeckWriteDtoToInsert(deckPayload),
    account_id: accountId,
    created_at: parseBackupTimestamp(date_creation, id),
    id: String(id),
    provider_type: ACCOUNT_PROVIDER_TYPE,
    updated_at: parseBackupTimestamp(date_update, id),
    version,
  };
}

function parseBackupTimestamp(value: string, deckId: Deck["id"]) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new HTTPException(400, {
      message: `Invalid backup timestamp for deck ${String(deckId)}`,
    });
  }

  return date;
}

export default routes;
