import * as z from "zod/mini";

export const JsonDataPackSchema = z.object({
  chapter: z.nullish(z.number()),
  code: z.string(),
  cycle_code: z.string(),
  date_release: z.nullish(z.iso.date()),
  name: z.string(),
  position: z.number(),
  preview: z.nullish(z.boolean()),
  size: z.nullish(z.number()),
  reprint_type: z.nullish(z.enum(["campaign", "player", "rcore"])),
  reprint_packs: z.nullish(z.array(z.string())),
  type: z.nullish(z.string()),
});

export type JsonDataPack = z.infer<typeof JsonDataPackSchema>;

export const PackSchema = z.extend(JsonDataPackSchema, {
  icon_url: z.nullish(z.string()),
  name: z.nullish(z.string()),
  official: z.nullish(z.boolean()),
  real_name: z.string(),
});

export type Pack = z.infer<typeof PackSchema>;
