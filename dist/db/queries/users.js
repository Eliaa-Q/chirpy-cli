import { db } from "../index.js";
import { eq } from "drizzle-orm";
import { users } from "../schema.js";
export async function createUser(user) {
    const [result] = await db
        .insert(users)
        .values(user)
        .onConflictDoNothing()
        .returning();
    return result;
}
export async function getUserByEmail(email) {
    const [result] = await db
        .select()
        .from(users)
        .where(eq(users.email, email));
    return result;
}
export async function deleteAllUsers() {
    await db.delete(users);
}
export async function updateUser(userId, email, hashedPassword) {
    const [user] = await db
        .update(users)
        .set({ email, hashedPassword, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning();
    return user;
}
export async function upgradeUserToChirpyRed(userId) {
    const [user] = await db
        .update(users)
        .set({ isChirpyRed: true, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning();
    return user;
}
