import * as z from "zod/mini";

export const DateRangeSchema = z._default(
  z.optional(z.tuple([z.string(), z.string()])),
  () =>
    [
      "2016-09",
      new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1)
        .toISOString()
        .slice(0, 7),
    ] as [string, string],
);

export type DateRange = z.infer<typeof DateRangeSchema>;
