import type { Kysely } from "kysely";
import type { DB } from "../db/schema.types.ts";
import { hashPassword } from "../features/auth/lib/crypto.ts";

export const TEST_ACCOUNT = {
  email: "test-account@example.com",
  name: "test-account",
  password: "SecurePassword123!",
};

export async function seedTestAccount(tx: Kysely<DB>) {
  const account = await tx
    .insertInto("account")
    .values({ name: TEST_ACCOUNT.name })
    .returning(["id"])
    .executeTakeFirstOrThrow();

  await tx
    .insertInto("account_identity")
    .values({
      account_id: account.id,
      email: TEST_ACCOUNT.email,
      password_hash: await hashPassword(TEST_ACCOUNT.password),
      provider: "email",
      provider_user_id: TEST_ACCOUNT.email,
      verified_at: new Date(),
    })
    .executeTakeFirstOrThrow();
}
