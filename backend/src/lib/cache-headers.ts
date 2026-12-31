import type { Context, MiddlewareHandler } from "hono";
import type { HonoEnv } from "./hono-env.ts";

export type CacheResource =
  | "cards"
  | "decklists"
  | "fan_made_project_info"
  | "grimoire"
  | "metadata"
  | "spotlight"
  | "taboo_sets_with_cards"
  | "version";

const SHORT_LIVED_CACHE_SECONDS = 15 * 60;
const VERSION_EDGE_CACHE_SECONDS = 5 * 60;
const shortLivedResources: CacheResource[] = [
  "fan_made_project_info",
  "grimoire",
  "spotlight",
];

type ApplyCacheHeadersOptions = {
  etag?: string;
  resource: CacheResource;
};

export function applyCacheHeaders(
  c: Context<HonoEnv>,
  options: ApplyCacheHeadersOptions,
) {
  c.header("Cache-Control", browserCacheControlHeader(options.resource));
  applyEdgeCacheHeaders(c, options.resource);
  if (options.etag != null) c.header("ETag", formatWeakEtag(options.etag));
}

export function applyEdgeCacheHeaders(
  c: Context<HonoEnv>,
  resource: CacheResource,
) {
  c.header(
    "Cloudflare-CDN-Cache-Control",
    cloudflareCacheControlHeader(resource),
  );
  c.header("Cache-Tag", `cache,${resource}`);
}

export function requestHasMatchingEtag(c: Context<HonoEnv>, etag: string) {
  const ifNoneMatch = c.req.header("If-None-Match");
  if (!ifNoneMatch) return false;

  const formattedEtag = formatWeakEtag(etag);

  return ifNoneMatch
    .split(",")
    .map((value) => value.trim())
    .some(
      (value) =>
        value === "*" || normalizeEtag(value) === normalizeEtag(formattedEtag),
    );
}

export function noStore(): MiddlewareHandler<HonoEnv> {
  return async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  };
}

export function publicCache(
  maxAge = 86400,
  immutable = false,
): MiddlewareHandler<HonoEnv> {
  return async (c, next) => {
    await next();

    if (c.res.status < 300 && !c.res.headers.has("Cache-Control")) {
      c.header("Cache-Control", publicCacheControlHeader(maxAge, immutable));
    }
  };
}

export function publicCacheControlHeader(maxAge = 86400, immutable = false) {
  const directives = ["public", `max-age=${maxAge}`];
  if (immutable) directives.push("immutable");
  return directives.join(", ");
}

function browserCacheControlHeader(resource: CacheResource) {
  return shortLivedResources.includes(resource)
    ? publicCacheControlHeader(SHORT_LIVED_CACHE_SECONDS)
    : "public, max-age=0, must-revalidate";
}

function cloudflareCacheControlHeader(resource: CacheResource) {
  return [
    "public",
    `s-maxage=${edgeCacheSeconds(resource)}`,
    "stale-while-revalidate=0",
  ].join(", ");
}

function edgeCacheSeconds(resource: CacheResource) {
  if (resource === "version") return VERSION_EDGE_CACHE_SECONDS;
  return shortLivedResources.includes(resource)
    ? SHORT_LIVED_CACHE_SECONDS
    : 86400;
}

function formatWeakEtag(etag: string) {
  if (etag.startsWith('W/"') && etag.endsWith('"')) return etag;
  if (etag.startsWith('"') && etag.endsWith('"')) return `W/${etag}`;
  return `W/"${etag}"`;
}

function normalizeEtag(etag: string) {
  return etag.startsWith("W/") ? etag.slice(2) : etag;
}
