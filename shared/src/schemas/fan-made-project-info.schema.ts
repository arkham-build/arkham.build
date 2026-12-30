import * as z from "zod/mini";
import { ProjectMetaSchema } from "./fan-made-project.schema.ts";

export const FanMadeProjectInfoSchema = z.object({
  bucket_path: z.string(),
  created_at: z.iso.datetime(),
  id: z.string(),
  meta: ProjectMetaSchema,
});

export type FanMadeProjectInfo = z.infer<typeof FanMadeProjectInfoSchema>;
