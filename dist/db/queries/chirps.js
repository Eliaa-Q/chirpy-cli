import { db } from "../index.js";
import { chirps } from "../schema.js";
import { asc, eq, and } from "drizzle-orm";
export async function createChirp(body, userId) {
    const [result] = await db
        .insert(chirps)
        .values({ body, userId })
        .returning();
    return result;
}
// Get all chirps ascending by createdAt
export async function getAllChirps(authorId) {
    if (authorId) {
        return db
            .select()
            .from(chirps)
            .where(eq(chirps.userId, authorId))
            .orderBy(asc(chirps.createdAt));
    }
    return db
        .select()
        .from(chirps)
        .orderBy(asc(chirps.createdAt));
}
// Get single chirp by ID
export async function getChirpById(id) {
    const [result] = await db.select().from(chirps).where(eq(chirps.id, id));
    return result;
}
export async function deleteChirpById(chirpId, userId) {
    const [deleted] = await db
        .delete(chirps)
        .where(and(eq(chirps.id, chirpId), (eq(chirps.userId, userId))))
        .returning();
    return deleted; // undefined if not found or user not author
}
