import { Hono } from "hono";
import { applyEdgeCacheHeaders, publicCache } from "../../lib/cache-headers.ts";
import type { HonoEnv } from "../../lib/hono-env.ts";
import { listActiveSpotlightItems } from "./queries.ts";

const routes = new Hono<HonoEnv>();

routes.use("*", publicCache(300));

routes.get("/", async (c) => {
  const data = await listActiveSpotlightItems(c.get("db"));

  applyEdgeCacheHeaders(c, "spotlight");
  return c.json({ data });
});

export default routes;
