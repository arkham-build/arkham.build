import { STATUS_CODES } from "node:http";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import * as z from "zod/mini";
import en from "zod/v4/locales/en.js";
import { ApiError } from "./arkhamdb/api-client/core/errors.ts";
import type { HonoEnv } from "./hono-env.ts";

z.config(en());

export function errorHandler(err: unknown, c: Context<HonoEnv>) {
  if (err instanceof ApiError) {
    if (err.status >= 500) logServerError(c, err, err.status);

    return c.json(
      {
        message: err.message,
      },
      err.status as ContentfulStatusCode,
    );
  }

  if (err instanceof HTTPException) {
    const body = formatError(err);
    if (err.status >= 500) logServerError(c, err, err.status);
    if (err.status === 400) logBadRequest(c, body);
    return c.json(body, err.status);
  }

  logServerError(c, err, 500);
  return c.json({ message: STATUS_CODES[500] as string }, 500);
}

function logServerError(c: Context<HonoEnv>, error: unknown, status: number) {
  c.get("logger")("error", "Internal server error", {
    method: c.req.method,
    path: c.req.path,
    status,
    error: error instanceof Error ? error.message : String(error),
    ...(error instanceof Error && error.stack ? { stack: error.stack } : {}),
  });
}

function logBadRequest(
  c: Context<HonoEnv>,
  body: { message: string; cause?: unknown },
) {
  c.get("logger")("warn", "Bad request", {
    method: c.req.method,
    error: body.message,
    cause: body.cause,
  });
}

function formatError(err: HTTPException & { cause?: unknown }) {
  return {
    message: err.message || (STATUS_CODES[err.status] as string),
    cause: formatErrorCause(err.cause),
  };
}

function formatErrorCause(cause: unknown) {
  if (cause instanceof z.core.$ZodError) return cause.issues;
  if (cause instanceof Error) return cause.message;
  if (cause != null && typeof cause === "object") return cause;
  return undefined;
}
