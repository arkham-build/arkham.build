import assert from "node:assert";
import { createHash, randomUUID } from "node:crypto";
import type { Deck } from "@arkham-build/shared";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { Transaction } from "kysely";
import * as z from "zod/mini";
import type { DB } from "../../db/schema.types.ts";
import {
  ArkhamDbContentSaveError,
  ArkhamDbDeckSnapshotUnavailableError,
  ArkhamDbOperationError,
  createArkhamDbDeck,
  deleteArkhamDbDeck,
  fetchArkhamDbDeck,
  fetchArkhamDbDeckBatch,
  fetchArkhamDbDeckManifest,
  saveArkhamDbDeck,
  upgradeArkhamDbDeck,
} from "../../lib/arkhamdb/api-client/user-service.ts";
import { ApiError } from "../../lib/arkhamdb/api-client/core/errors.ts";
import { getAccountIdentityByAccountIdAndProvider } from "../../lib/auth/account-identities.ts";
import { calculateDeckUpgradeXp } from "../../lib/deck-upgrade.ts";
import {
  ACCOUNT_PROVIDER_TYPE,
  mapDeckRowToDto,
  mapDeckWriteDtoToInsert,
} from "../../lib/deck-mapping.ts";
import type { OAuthBearerHonoEnv } from "../../lib/hono-env.ts";
import {
  collectAccountDeckHistoryIds,
  findAccountDeckById,
  listAccountDecksByIds,
  listAccountDecksForManifest,
  lockAccountDeckById,
} from "../decks/queries.ts";
import type {
  OAuthDeckSource,
  OAuthDeckTarget,
  OAuthDeckWrite,
} from "./dtos.ts";

type DeckContext = Context<OAuthBearerHonoEnv>;
type ManifestItem = {
  source: OAuthDeckSource;
  id: string | number;
  updatedAt: string;
  version: string;
};

export async function getOAuthDeckManifest(
  c: DeckContext,
  source: OAuthDeckSource | undefined,
) {
  const db = c.get("db");
  const accountId = c.get("account").id;
  const includeAccount = source == null || source === "account";
  const includeArkhamDb = source == null || source === "arkhamdb";
  const decks: ManifestItem[] = [];

  if (includeAccount) {
    const accountDecks = await listAccountDecksForManifest(db, accountId);
    decks.push(
      ...accountDecks.map((deck) => ({
        source: "account" as const,
        id: deck.id,
        updatedAt: deck.updated_at.toISOString(),
        version: deck.version,
      })),
    );
  }

  const arkhamDbIdentity = await getAccountIdentityByAccountIdAndProvider(
    db,
    accountId,
    "arkhamdb",
  );
  let arkhamDbAvailable = false;
  let arkhamDbSyncToken: string | null = null;

  if (includeArkhamDb && arkhamDbIdentity) {
    try {
      const manifest = await fetchArkhamDbDeckManifest(c, accountId, {
        force: true,
      });
      arkhamDbSyncToken = manifest.arkhamdbSyncToken;
      decks.push(
        ...manifest.decks.map((deck) => ({
          source: "arkhamdb" as const,
          id: deck.id,
          updatedAt: deck.updatedAt,
          version: deck.version,
        })),
      );
      arkhamDbAvailable = true;
    } catch (error) {
      if (!isArkhamDbUnavailable(error)) throw error;

      c.get("logger")("warn", "ArkhamDB OAuth deck manifest unavailable", {
        accountId,
        error: error.message,
        ...(error instanceof ApiError ? { status: error.status } : {}),
      });
    }
  } else if (!includeArkhamDb && arkhamDbIdentity) {
    arkhamDbAvailable = true;
  }

  const orderedDecks = orderManifestItems(decks);
  return {
    version: createManifestVersion(orderedDecks),
    arkhamdbSyncToken: arkhamDbSyncToken,
    providers: {
      account: { available: true },
      arkhamdb: { available: arkhamDbAvailable },
    },
    decks: orderedDecks,
  };
}

export async function getOAuthDeckBatch(
  c: DeckContext,
  targets: OAuthDeckTarget[],
  arkhamDbSyncToken: string | null | undefined,
) {
  const accountId = c.get("account").id;
  const accountIds = [
    ...new Set(
      targets
        .filter((target) => target.source === "account")
        .map((target) => target.id),
    ),
  ];
  const arkhamDbIds = [
    ...new Set(
      targets
        .filter((target) => target.source === "arkhamdb")
        .map((target) => target.id),
    ),
  ];

  const accountDecks = await listAccountDecksByIds(
    c.get("db"),
    accountId,
    accountIds,
  );
  const decksByTarget = new Map<string, Deck>(
    accountDecks.map((deck) => [
      targetKey("account", deck.id),
      mapDeckRowToDto(deck),
    ]),
  );

  if (arkhamDbIds.length) {
    assert(
      arkhamDbSyncToken,
      "ArkhamDB batch targets require a manifest sync token.",
    );
    const arkhamDbDecks = await requireArkhamDb(() =>
      fetchArkhamDbDeckBatch(c, accountId, arkhamDbIds, arkhamDbSyncToken),
    );
    for (const deck of arkhamDbDecks) {
      decksByTarget.set(targetKey("arkhamdb", deck.id), deck);
    }
  }

  return targets.map((target) => {
    const deck = decksByTarget.get(targetKey(target.source, target.id));
    if (!deck) throw deckNotFound();
    return deck;
  });
}

export async function getOAuthDeck(
  c: DeckContext,
  source: OAuthDeckSource,
  id: string | number,
) {
  const accountId = c.get("account").id;
  if (source === "arkhamdb") {
    return await requireArkhamDb(() => fetchArkhamDbDeck(c, accountId, id));
  }

  const deck = await findAccountDeckById(c.get("db"), accountId, String(id));
  if (!deck) throw deckNotFound();
  return mapDeckRowToDto(deck);
}

export async function createOAuthDeck(
  c: DeckContext,
  source: OAuthDeckSource,
  payload: OAuthDeckWrite,
) {
  const accountId = c.get("account").id;
  if (source === "arkhamdb") {
    return await requireArkhamDb(() =>
      createArkhamDbDeck(c, accountId, payload),
    );
  }

  const now = new Date();
  const deck = await c
    .get("db")
    .insertInto("deck")
    .values({
      ...mutableDeckValues(payload, null, null),
      account_id: accountId,
      created_at: now,
      id: randomUUID(),
      provider_type: ACCOUNT_PROVIDER_TYPE,
      updated_at: now,
      version: "0.1",
    })
    .returningAll()
    .executeTakeFirstOrThrow();
  return mapDeckRowToDto(deck);
}

export async function updateOAuthDeck(
  c: DeckContext,
  source: OAuthDeckSource,
  id: string | number,
  payload: OAuthDeckWrite,
) {
  const accountId = c.get("account").id;
  if (source === "arkhamdb") {
    return await requireArkhamDb(() =>
      saveArkhamDbDeck(c, accountId, id, payload),
    );
  }
  return await c
    .get("db")
    .transaction()
    .execute(async (tx: Transaction<DB>) => {
      const current = await lockAccountDeckById(tx, accountId, String(id));
      if (!current) throw deckNotFound();

      const updated = await tx
        .updateTable("deck")
        .set({
          ...mutableDeckValues(payload, current.prev_deck, current.next_deck),
          updated_at: new Date(),
          version: incrementDeckVersion(current.version),
        })
        .where("account_id", "=", accountId)
        .where("id", "=", current.id)
        .where("provider_type", "=", ACCOUNT_PROVIDER_TYPE)
        .returningAll()
        .executeTakeFirstOrThrow();
      return mapDeckRowToDto(updated);
    });
}

export async function upgradeOAuthDeck(
  c: DeckContext,
  source: OAuthDeckSource,
  id: string | number,
  payload: OAuthDeckWrite,
) {
  const accountId = c.get("account").id;
  if (source === "arkhamdb") {
    return await upgradeOAuthArkhamDbDeck(c, accountId, id, payload);
  }
  return await c
    .get("db")
    .transaction()
    .execute(async (tx: Transaction<DB>) => {
      const current = await lockAccountDeckById(tx, accountId, String(id));
      if (!current) throw deckNotFound();
      if (current.next_deck != null) {
        throw new HTTPException(409, {
          message: "Deck already has an upgrade",
        });
      }

      calculateDeckUpgradeXp(mapDeckRowToDto(current), payload);

      const now = new Date();
      const childId = randomUUID();
      const child = await tx
        .insertInto("deck")
        .values({
          ...mutableDeckValues(payload, current.id, null),
          account_id: accountId,
          created_at: now,
          id: childId,
          provider_type: ACCOUNT_PROVIDER_TYPE,
          updated_at: now,
          version: "0.1",
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      await tx
        .updateTable("deck")
        .set({
          next_deck: childId,
          updated_at: now,
          version: incrementDeckVersion(current.version),
        })
        .where("account_id", "=", accountId)
        .where("id", "=", current.id)
        .where("provider_type", "=", ACCOUNT_PROVIDER_TYPE)
        .executeTakeFirstOrThrow();

      return mapDeckRowToDto(child);
    });
}

export async function deleteOAuthDeck(
  c: DeckContext,
  source: OAuthDeckSource,
  id: string | number,
  all: boolean,
) {
  const accountId = c.get("account").id;

  if (source === "arkhamdb") {
    await requireArkhamDb(() => deleteArkhamDbDeck(c, accountId, id, all));
    return;
  }

  await c
    .get("db")
    .transaction()
    .execute(async (tx: Transaction<DB>) => {
      const current = await lockAccountDeckById(tx, accountId, String(id));
      if (!current) throw deckNotFound();

      const ids = all
        ? await collectAccountDeckHistoryIds(tx, accountId, current)
        : [current.id];

      const affectedDecks = await tx
        .selectFrom("deck")
        .select(["id", "version"])
        .where("account_id", "=", accountId)
        .where("provider_type", "=", ACCOUNT_PROVIDER_TYPE)
        .where("id", "not in", ids)
        .where((eb) =>
          eb.or([eb("prev_deck", "in", ids), eb("next_deck", "in", ids)]),
        )
        .forUpdate()
        .execute();

      await tx
        .deleteFrom("deck")
        .where("account_id", "=", accountId)
        .where("provider_type", "=", ACCOUNT_PROVIDER_TYPE)
        .where("id", "in", ids)
        .execute();

      const now = new Date();

      for (const deck of affectedDecks) {
        await tx
          .updateTable("deck")
          .set({
            updated_at: now,
            version: incrementDeckVersion(deck.version),
          })
          .where("account_id", "=", accountId)
          .where("provider_type", "=", ACCOUNT_PROVIDER_TYPE)
          .where("id", "=", deck.id)
          .executeTakeFirstOrThrow();
      }
    });
}

function mutableDeckValues(
  deck: OAuthDeckWrite,
  previousDeck: string | null,
  nextDeck: string | null,
) {
  return mapDeckWriteDtoToInsert({
    ...deck,
    next_deck: nextDeck,
    previous_deck: previousDeck,
  });
}

async function upgradeOAuthArkhamDbDeck(
  c: DeckContext,
  accountId: string,
  id: string | number,
  payload: OAuthDeckWrite,
) {
  const current = await requireArkhamDb(() =>
    fetchArkhamDbDeck(c, accountId, id),
  );
  if (current.next_deck != null) {
    throw new HTTPException(409, { message: "Deck already has an upgrade" });
  }

  const upgradeXp = calculateDeckUpgradeXp(current, payload);

  return await requireArkhamDb(() =>
    upgradeArkhamDbDeck(c, accountId, id, {
      ...payload,
      exile_string: payload.exile_string,
      meta: payload.meta,
      xp: upgradeXp,
    }),
  );
}

function incrementDeckVersion(version: string) {
  const match = /^(\d+)\.(\d+)$/.exec(version);
  assert(match, "Stored deck version must match <major>.<minor>.");

  const major = Number(match[1]);
  const minor = Number(match[2]);
  return `${major}.${minor + 1}`;
}

function orderManifestItems(items: ManifestItem[]) {
  return [...items].sort((left, right) => {
    const leftKey = manifestItemKey(left);
    const rightKey = manifestItemKey(right);
    if (leftKey < rightKey) return -1;
    if (leftKey > rightKey) return 1;
    return 0;
  });
}

function createManifestVersion(items: ManifestItem[]) {
  const hash = createHash("sha256");
  for (const item of items) hash.update(manifestItemKey(item));
  return hash.digest("hex");
}

function manifestItemKey(item: ManifestItem) {
  return `${item.source}:${String(item.id)}:${item.version}:${item.updatedAt}\n`;
}

function targetKey(source: OAuthDeckSource, id: string | number) {
  return `${source}:${String(id)}`;
}

async function requireArkhamDb<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof ArkhamDbContentSaveError) {
      throw new HTTPException(409, { message: error.message });
    }
    if (error instanceof ArkhamDbDeckSnapshotUnavailableError) {
      throw new HTTPException(409, { message: error.message });
    }
    if (
      error instanceof ArkhamDbOperationError &&
      (error.status === 400 || error.status === 409)
    ) {
      throw new HTTPException(error.status, { message: error.message });
    }
    if (error instanceof ApiError && error.status === 404) {
      throw deckNotFound();
    }
    if (isArkhamDbUnavailable(error)) {
      throw new HTTPException(503, { message: "ArkhamDB is unavailable" });
    }
    throw error;
  }
}

function isArkhamDbUnavailable(error: unknown): error is Error {
  return (
    error instanceof ApiError ||
    error instanceof z.core.$ZodError ||
    (error instanceof Error &&
      error.message === "Missing ArkhamDB identity or OAuth token for account.")
  );
}

function deckNotFound() {
  return new HTTPException(404, { message: "Deck not found" });
}
