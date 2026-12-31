import { Hono } from "hono";
import { applyCacheHeaders } from "../../lib/cache-headers.ts";
import type { HonoEnv } from "../../lib/hono-env.ts";
import { listActiveSpotlightItems } from "./queries.ts";

const routes = new Hono<HonoEnv>();

routes.get("/", async (c) => {
  const data = await listActiveSpotlightItems(c.get("db"));

  applyCacheHeaders(c, { resource: "spotlight" });
  return c.json({ data });
});

export default routes;
