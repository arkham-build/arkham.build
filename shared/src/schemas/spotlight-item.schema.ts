import * as z from "zod/mini";

export const SpotlightItemSchema = z.object({
  created_at: z.iso.datetime(),
  description: z.string().check(z.minLength(1)),
  ends_at: z.nullable(z.iso.datetime()),
  id: z.string(),
  image_alt: z.nullable(z.string()),
  image_layout: z.enum(["banner", "side"]),
  image_url: z.nullable(z.string()),
  link_label: z.string().check(z.minLength(1)),
  link_url: z.string().check(z.minLength(1)),
  placement: z.enum(["news", "spotlight"]),
  position: z.int(),
  starts_at: z.iso.datetime(),
  subtitle: z.nullable(z.string()),
  title: z.string().check(z.minLength(1)),
});

export type SpotlightItem = z.infer<typeof SpotlightItemSchema>;
