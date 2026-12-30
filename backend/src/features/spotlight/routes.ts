import { Hono } from "hono";
import { publicCache } from "../../lib/cache-headers.ts";
import type { HonoEnv } from "../../lib/hono-env.ts";
import { listActiveSpotlightItems } from "./queries.ts";

const routes = new Hono<HonoEnv>();

routes.use("*", publicCache(300));

routes.get("/", async (c) => {
  const data = await listActiveSpotlightItems(c.get("db"));
  return c.json({ data });
});

export default routes;
