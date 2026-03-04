import { describe, it, expect, beforeAll } from "vitest";
import { makeJWT, validateJWT, hashPassword, checkPasswordHash } from "./auth";
describe("JWT", () => {
    const userID = "123e4567-e89b-12d3-a456-426614174000";
    const secret = "supersecret";
    it("should create and validate a JWT", () => {
        const token = makeJWT(userID, 60, secret);
        const decodedUserID = validateJWT(token, secret);
        expect(decodedUserID).toBe(userID);
    });
    it("should reject tokens signed with wrong secret", () => {
        const token = makeJWT(userID, 60, secret);
        expect(() => validateJWT(token, "wrongsecret")).toThrow();
    });
    it("should reject expired tokens", async () => {
        const token = makeJWT(userID, 1, secret);
        await new Promise((r) => setTimeout(r, 2000));
        expect(() => validateJWT(token, secret)).toThrow();
    });
});
describe("Password Hashing", () => {
    const password1 = "correctPassword123!";
    const password2 = "anotherPassword456!";
    let hash1;
    let hash2;
    beforeAll(async () => {
        hash1 = await hashPassword(password1);
        hash2 = await hashPassword(password2);
    });
    it("should return true for the correct password", async () => {
        const result = await checkPasswordHash(password1, hash1);
        expect(result).toBe(true);
    });
    it("should return false for incorrect password", async () => {
        const result = await checkPasswordHash(password2, hash1);
        expect(result).toBe(false);
    });
});
