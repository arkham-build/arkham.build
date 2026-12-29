import { HTTPException } from "hono/http-exception";
import { validator } from "hono/validator";
import * as z from "zod/mini";
import en from "zod/v4/locales/en.js";

z.config(en());

export function zodValidator<T>(
  type: "json" | "form" | "query",
  schema: z.core.$ZodType<T>,
) {
  return validator(type, (value) => {
    const result = z.safeParse(schema, value);

    if (!result.success) {
      throw new HTTPException(400, {
        cause: result.error,
      });
    }

    return result.data;
  });
}
