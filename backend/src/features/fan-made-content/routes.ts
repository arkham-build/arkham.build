import { FanMadeProjectInfoSchema } from "@arkham-build/shared";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { applyCacheHeaders } from "../../lib/cache-headers.ts";
import type { HonoEnv } from "../../lib/hono-env.ts";
import {
  findFanMadeProjectInfoById,
  listFanMadeProjectInfos,
} from "./queries.ts";

const routes = new Hono<HonoEnv>();

routes.get("/", async (c) => {
  const projects = await listFanMadeProjectInfos(c.get("db"));
  const data = projects.map(parseFanMadeProjectInfo);

  applyCacheHeaders(c, { resource: "fan_made_project_info" });
  return c.json({ data });
});

routes.get("/:id", async (c) => {
  const project = await findFanMadeProjectInfoById(
    c.get("db"),
    c.req.param("id"),
  );

  if (!project) {
    throw new HTTPException(404, { message: "Project not found." });
  }

  return c.json(parseFanMadeProjectInfo(project));
});

function parseFanMadeProjectInfo(
  project: Awaited<ReturnType<typeof listFanMadeProjectInfos>>[number],
) {
  return FanMadeProjectInfoSchema.parse({
    ...project,
    created_at: project.created_at.toISOString(),
  });
}

export default routes;
