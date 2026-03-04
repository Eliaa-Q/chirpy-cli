import jwt from "jsonwebtoken";
import { UnauthorizedError } from "./index.js"; // <-- import from index.ts
import argon2 from "argon2";
import crypto from "crypto";
/* ---------------- Password Hashing ---------------- */
export async function hashPassword(password) {
    return argon2.hash(password);
}
export async function checkPasswordHash(password, hash) {
    return argon2.verify(hash, password);
}
export function makeJWT(userID, expiresIn, secret) {
    const iat = Math.floor(Date.now() / 1000);
    const payload = {
        iss: "chirpy",
        sub: userID,
        iat,
        exp: iat + expiresIn,
    };
    return jwt.sign(payload, secret);
}
export function validateJWT(tokenString, secret) {
    try {
        const decoded = jwt.verify(tokenString, secret);
        if (!decoded.sub || typeof decoded.sub !== "string") {
            throw new UnauthorizedError("Invalid token");
        }
        return decoded.sub;
    }
    catch {
        throw new UnauthorizedError("Invalid or expired token");
    }
}
export function getBearerToken(req) {
    const authHeader = req.get("Authorization");
    if (!authHeader) {
        throw new UnauthorizedError("Missing Authorization header");
    }
    if (!authHeader.startsWith("Bearer ")) {
        throw new UnauthorizedError("Invalid Authorization header format");
    }
    return authHeader.replace("Bearer ", "").trim();
}
//To refresh
export function makeRefreshToken() {
    return crypto.randomBytes(32).toString("hex");
}
/*-----------------API KEY for Web Hook-----------*/
export function getAPIKey(req) {
    const authHeader = req.get("Authorization");
    if (!authHeader) {
        throw new UnauthorizedError("Missing Authorization header");
    }
    if (!authHeader.startsWith("ApiKey ")) {
        throw new UnauthorizedError("Invalid Authorization header format");
    }
    return authHeader.replace("ApiKey ", "").trim();
}
