import jwt, { JwtPayload } from "jsonwebtoken";
import { UnauthorizedError, BadRequestError } from "./index.js"; // <-- import from index.ts

import argon2 from "argon2";
import { Request } from "express";
import crypto from "crypto";
/* ---------------- Password Hashing ---------------- */

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password);
}

export async function checkPasswordHash(
  password: string,
  hash: string
): Promise<boolean> {
  return argon2.verify(hash, password);
}

/* ---------------- JWT ---------------- */

type Payload = Pick<JwtPayload, "iss" | "sub" | "iat" | "exp">;

export function makeJWT(
  userID: string,
  expiresIn: number,
  secret: string
): string {
  const iat = Math.floor(Date.now() / 1000);

  const payload: Payload = {
    iss: "chirpy",
    sub: userID,
    iat,
    exp: iat + expiresIn,
  };

  return jwt.sign(payload, secret);
}

export function validateJWT(
  tokenString: string,
  secret: string
): string {
  try {
    const decoded = jwt.verify(tokenString, secret) as JwtPayload;

    if (!decoded.sub || typeof decoded.sub !== "string") {
      throw new UnauthorizedError("Invalid token");
    }

    return decoded.sub;
  } catch {
    throw new UnauthorizedError("Invalid or expired token");
  }
}
export function getBearerToken(req: Request): string {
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
export function makeRefreshToken(): string {
  return crypto.randomBytes(32).toString("hex");
}
/*-----------------API KEY for Web Hook-----------*/
export function getAPIKey(req: Request): string {
  const authHeader = req.get("Authorization");

  if (!authHeader) {
    throw new UnauthorizedError("Missing Authorization header");
  }

  if (!authHeader.startsWith("ApiKey ")) {
    throw new UnauthorizedError("Invalid Authorization header format");
  }

  return authHeader.replace("ApiKey ", "").trim();
}
