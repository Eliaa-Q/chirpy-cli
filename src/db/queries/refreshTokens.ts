import { db } from "../index.js"; // adjust if your db export path differs
import { refreshTokens } from "../schema.js";
import { eq } from "drizzle-orm";

/* ---------------- Create Refresh Token ---------------- */

export async function createRefreshToken({
  token,
  userId,
  expiresAt,
}: {
  token: string;
  userId: string;
  expiresAt: Date;
}) {
  const now = new Date();

  await db.insert(refreshTokens).values({
    token,
    userId,
    expiresAt,
    createdAt: now,
    updatedAt: now,
    revokedAt: null,
  });
}

/* ---------------- Get Refresh Token ---------------- */

export async function getRefreshToken(token: string) {
  const [result] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.token, token));

  return result;
}

/* ---------------- Revoke Refresh Token ---------------- */

export async function revokeRefreshToken(token: string) {
  const now = new Date();

  await db
    .update(refreshTokens)
    .set({
      revokedAt: now,
      updatedAt: now,
    })
    .where(eq(refreshTokens.token, token));
}
