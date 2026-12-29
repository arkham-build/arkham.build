import * as z from "zod/mini";
import { PATTERN_VALID_USERNAME } from "./auth.schema.ts";

export const UpdateProfileRequestSchema = z.object({
  username: z
    .string()
    .check(
      z.minLength(3),
      z.maxLength(64),
      z.regex(new RegExp(PATTERN_VALID_USERNAME)),
    ),
});

export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;
