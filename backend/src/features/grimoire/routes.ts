import {
  CardErrataResponseSchema,
  CardFaqResponseSchema,
  GrimoireResponseSchema,
} from "@arkham-build/shared";
import { Hono } from "hono";
import type { Database } from "../../db/db.ts";
import {
  getAllErrata,
  getAllFaq,
  getAllGrimoireEntries,
  getAllGrimoireSections,
  getAllRulesVersions,
  getErrataForCard,
  getFaqForCard,
} from "../../db/queries/grimoire.ts";
import {
  applyCacheHeaders,
  publicCache,
  requestHasMatchingEtag,
} from "../../lib/cache-headers.ts";
import type { HonoEnv } from "../../lib/hono-env.ts";
import { getDataVersionByLocale } from "../cache/queries.ts";

export const faqRoutes = new Hono<HonoEnv>();
faqRoutes.use("*", publicCache());
faqRoutes.get("/card/:code", async (c) => {
  const data = await getFaqForCard(c.get("db"), c.req.param("code"));
  const faqs = CardFaqResponseSchema.parse(data);
  return c.json(faqs);
});

export const errataRoutes = new Hono<HonoEnv>();
errataRoutes.use("*", publicCache());
errataRoutes.get("/card/:code", async (c) => {
  const data = await getErrataForCard(c.get("db"), c.req.param("code"));
  const errata = CardErrataResponseSchema.parse(data);
  return c.json(errata);
});

export const grimoireRoutes = new Hono<HonoEnv>();
grimoireRoutes.get("/", async (c) => {
  const db = c.get("db");
  const dataVersion = await getDataVersionByLocale(db, "en");
  const etag = `grimoire:v2:${dataVersion.cards_updated_at.valueOf()}`;
  const data = requestHasMatchingEtag(c, etag) ? null : await getGrimoire(db);

  applyCacheHeaders(c, { etag, resource: "grimoire" });
  return data == null ? c.body(null, 304) : c.json(data);
});

async function getGrimoire(db: Database) {
  const [entries, errata, faq, rulesVersions, sections] = await Promise.all([
    getAllGrimoireEntries(db),
    getAllErrata(db),
    getAllFaq(db),
    getAllRulesVersions(db),
    getAllGrimoireSections(db),
  ]);

  return GrimoireResponseSchema.parse({
    entries,
    errata,
    faq,
    rules_versions: rulesVersions,
    sections,
  });
}
