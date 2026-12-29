import * as z from "zod/mini";

export const GrimoireEntrySchema = z.object({
  citation: z.string(),
  id: z.string(),
  references: z.nullish(z.array(z.string())),
  section: z.string(),
  text: z.nullish(z.string()),
  title: z.string(),
});

export type GrimoireEntry = z.infer<typeof GrimoireEntrySchema>;

export const GrimoireSectionSchema = z.object({
  citation: z.nullish(z.string()),
  id: z.string(),
  position: z.int(),
  text: z.nullish(z.string()),
  title: z.string(),
});

export type GrimoireSection = z.infer<typeof GrimoireSectionSchema>;
