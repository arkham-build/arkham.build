import * as z from "zod/mini";
import { utf8ByteLength } from "../lib/validation.ts";
import {
  CollectionSchema,
  RemoteSettingsSchema,
} from "../schemas/settings.schema.ts";

export const REMOTE_SETTINGS_MAX_BYTES = 64 * 1024;

const RemoteSettingsRequestSchema = z
  .partial(RemoteSettingsSchema)
  .check(
    z.refine(
      (value) =>
        utf8ByteLength(JSON.stringify(value)) <= REMOTE_SETTINGS_MAX_BYTES,
    ),
  );

export const SettingsRequestSchema = z.object({
  collection: z.nullable(CollectionSchema),
  expectedRevision: z.nullable(z.uuid()),
  settings: z.nullable(RemoteSettingsRequestSchema),
});

export type SettingsRequest = z.infer<typeof SettingsRequestSchema>;

export const SettingsResponseSchema = z.object({
  collection: z.nullable(CollectionSchema),
  revision: z.nullable(z.uuid()),
  settings: z.nullable(RemoteSettingsRequestSchema),
});

export type SettingsResponse = z.infer<typeof SettingsResponseSchema>;
