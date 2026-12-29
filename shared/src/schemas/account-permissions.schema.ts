import * as z from "zod/mini";

export const ACCOUNT_PERMISSIONS = {
  SCANS_DOWNLOAD: "scans:download",
} as const;

export type AccountPermission =
  (typeof ACCOUNT_PERMISSIONS)[keyof typeof ACCOUNT_PERMISSIONS];
export type AccountPermissions = AccountPermission[];

export const AccountPermissionSchema: z.ZodMiniType<AccountPermission> =
  z.literal(Object.values(ACCOUNT_PERMISSIONS));
export const AccountPermissionsSchema: z.ZodMiniType<AccountPermissions> =
  z.pipe(
    z.array(z.string()),
    z.transform((permissions) =>
      permissions.flatMap((permission) => {
        const result = AccountPermissionSchema.safeParse(permission);
        return result.success ? [result.data] : [];
      }),
    ),
  );
