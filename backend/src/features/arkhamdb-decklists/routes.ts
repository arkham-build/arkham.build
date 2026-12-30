import { STATUS_CODES } from "node:http";
import { DecklistSearchRequestSchema } from "@arkham-build/shared";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { applyEdgeCacheHeaders, publicCache } from "../../lib/cache-headers.ts";
import type { HonoEnv } from "../../lib/hono-env.ts";
import { zodValidator } from "../../lib/validation.ts";
import { findDecklistMetaById, searchDecklists } from "./queries.ts";

const routes = new Hono<HonoEnv>();

routes.use("*", publicCache(86400, true));

routes.get(
  "/search",
  zodValidator("query", DecklistSearchRequestSchema),
  async (c) => {
    const response = await searchDecklists(c.get("db"), c.req.valid("query"));

    applyEdgeCacheHeaders(c, "decklists");
    return c.json(response);
  },
);

routes.get("/:id/meta", async (c) => {
  const id = c.req.param("id");
  const meta = await findDecklistMetaById(c.get("db"), Number(id));

  if (!meta) {
    throw new HTTPException(404, {
      message: STATUS_CODES[404] as string,
      cause: `Decklist with ID ${id} not found.`,
    });
  }

  return c.json(meta);
});

export default routes;
