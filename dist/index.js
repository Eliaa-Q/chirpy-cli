import express from "express";
import { config } from "./config.js";
import postgres from "postgres";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import { createUser, deleteAllUsers, getUserByEmail, updateUser, upgradeUserToChirpyRed } from "./db/queries/users.js";
import { createChirp, getAllChirps, getChirpById, deleteChirpById } from "./db/queries/chirps.js";
import { createRefreshToken, getRefreshToken, revokeRefreshToken, } from "./db/queries/refreshTokens.js";
import { hashPassword, checkPasswordHash, makeJWT, validateJWT, getBearerToken, makeRefreshToken, getAPIKey, } from "./auth.js";
const migrationClient = postgres(config.db.url, { max: 1 });
await migrate(drizzle(migrationClient), config.db.migrationConfig);
//has dbUrl too
/*---------------------Error Types----------------*/
//400 BadRequestError
//401 UnauthorizedError
//403 ForbiddenError
//404 NotFoundError
export class BadRequestError extends Error {
    constructor(message) {
        super(message);
    }
}
export class UnauthorizedError extends Error {
    constructor(message) {
        super(message);
    }
}
export class ForbiddenError extends Error {
    constructor(message) {
        super(message);
    }
}
export class NotFoundError extends Error {
    constructor(message) {
        super(message);
    }
}
/*------------------------Starting the app------------------------*/
const app = express();
const PORT = 8080;
//lets code handle json
app.use(express.json());
/* ---------------- Health Check ---------------- */
function handlerReadiness(req, res) {
    res
        .set("Content-Type", "text/plain")
        .send("OK");
}
/* ---------------- Logging Middleware ---------------- */
function middlewareLogResponses(req, res, next) {
    res.on("finish", () => {
        if (res.statusCode !== 200) {
            console.log(`[NON-OK] ${req.method} ${req.url} - Status: ${res.statusCode}`);
        }
    });
    next();
}
/* ---------------- Metrics Middleware ---------------- */
function middlewareMetricsInc(req, res, next) {
    res.on("finish", () => {
        config.api.fileserverHits++;
    });
    next();
}
/* ---------------- Metrics Handlers ---------------- */
// GET /metrics
function handlerMetrics(req, res) {
    res
        .set("Content-Type", "text/html; charset=utf-8")
        .send(`
<html>
  <body>
    <h1>Welcome, Chirpy Admin</h1>
    <p>Chirpy has been visited ${config.api.fileserverHits} times!</p>
  </body>
</html>
`);
}
/*------------------------------Reset-----------------*/
// GET admin /reset
async function handlerReset(req, res, next) {
    try {
        if (config.api.platform !== "dev") {
            throw new ForbiddenError("Forbidden");
        }
        await deleteAllUsers();
        config.api.fileserverHits = 0;
        res.status(200).send("Users deleted");
    }
    catch (err) {
        next(err);
    }
}
/*-------------------------Validate Chirp------------------------*/
function handlerValidateChirp(req, res, next) {
    try {
        const body = req.body?.body;
        if (typeof body !== "string") {
            res.status(400).json({ error: "Something went wrong" });
            return;
        }
        if (body.length > 140) {
            throw new BadRequestError("Chirp is too long. Max length is 140");
        }
        const profaneWords = ["kerfuffle", "sharbert", "fornax"];
        const cleaned = body
            .split(" ")
            .map(word => {
            if (profaneWords.includes(word.toLowerCase())) {
                return "****";
            }
            return word;
        })
            .join(" ");
        res.status(200).json({ cleanedBody: cleaned });
    }
    catch (err) {
        next(err);
    }
}
/*---------------------------Handle Errors-----------------------*/
function errorHandler(err, req, res, next) {
    if (err instanceof BadRequestError)
        return res.status(400).json({ error: err.message });
    if (err instanceof UnauthorizedError)
        return res.status(401).json({ error: err.message });
    if (err instanceof ForbiddenError)
        return res.status(403).json({ error: err.message });
    if (err instanceof NotFoundError)
        return res.status(404).json({ error: err.message });
    console.error(err); // Log unexpected errors
    return res.status(500).json({ error: "Something went wrong on our end" });
}
async function handlerCreateUser(req, res, next) {
    try {
        const { email, password } = req.body;
        if (typeof email !== "string" || typeof password !== "string") {
            throw new BadRequestError("Email amd Password are  required");
        }
        const hashedPassword = await hashPassword(password);
        const user = await createUser({ email, hashedPassword, });
        if (!user) {
            throw new BadRequestError("User already exists");
        }
        const response = {
            id: user.id,
            email: user.email,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
            isChirpyRed: user.isChirpyRed,
        };
        res.status(201).json(response);
    }
    catch (err) {
        next(err);
    }
}
/*-------------------------create chirps-------------------*/
async function handlerCreateChirp(req, res, next) {
    try {
        const token = getBearerToken(req);
        const userId = validateJWT(token, config.jwt.secret);
        const { body } = req.body;
        if (typeof body !== "string") {
            throw new BadRequestError("Invalid request body");
        }
        if (body.length > 140) {
            throw new BadRequestError("Chirp is too long. Max length is 140");
        }
        const profaneWords = ["kerfuffle", "sharbert", "fornax"];
        const cleanedBody = body
            .split(" ")
            .map((word) => profaneWords.includes(word.toLowerCase()) ? "****" : word)
            .join(" ");
        const chirp = await createChirp(cleanedBody, userId);
        res.status(201).json({
            id: chirp.id,
            createdAt: chirp.createdAt,
            updatedAt: chirp.updatedAt,
            body: chirp.body,
            userId: chirp.userId,
        });
    }
    catch (err) {
        next(err);
    }
}
/*-----------------------Get Chiprs----------------*/
async function handlerGetAllChirps(req, res, next) {
    try {
        // 1️⃣ Get sort query param
        let sort = "asc";
        const sortQuery = req.query.sort;
        if (sortQuery === "desc") {
            sort = "desc";
        }
        // 2️⃣ Get chirps (already ascending from DB)
        const chirps = await getAllChirps();
        // 3️⃣ Sort in memory
        chirps.sort((a, b) => {
            const aTime = new Date(a.createdAt).getTime();
            const bTime = new Date(b.createdAt).getTime();
            if (sort === "asc") {
                return aTime - bTime;
            }
            else {
                return bTime - aTime;
            }
        });
        res.status(200).json(chirps);
    }
    catch (err) {
        next(err);
    }
}
async function handlerGetChirpById(req, res, next) {
    try {
        // Ensure chirpId is a string
        const chirpId = Array.isArray(req.params.chirpId)
            ? req.params.chirpId[0]
            : req.params.chirpId;
        const chirp = await getChirpById(chirpId);
        if (!chirp) {
            throw new NotFoundError("Chirp not found");
        }
        res.status(200).json(chirp);
    }
    catch (err) {
        next(err);
    }
}
/*--------------------------Login User---------------------------*/
const ACCESS_EXPIRATION = 60 * 60; // 1 hour
const REFRESH_EXPIRATION_DAYS = 60;
async function handlerLogin(req, res, next) {
    try {
        const { email, password } = req.body;
        if (typeof email !== "string" || typeof password !== "string") {
            throw new UnauthorizedError("incorrect email or password");
        }
        const user = await getUserByEmail(email);
        if (!user)
            throw new UnauthorizedError("incorrect email or password");
        const valid = await checkPasswordHash(password, user.hashedPassword);
        if (!valid)
            throw new UnauthorizedError("incorrect email or password");
        // Create access token
        const token = makeJWT(user.id, ACCESS_EXPIRATION, config.jwt.secret);
        // Create refresh token
        const refreshToken = makeRefreshToken();
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + REFRESH_EXPIRATION_DAYS);
        await createRefreshToken({
            token: refreshToken,
            userId: user.id,
            expiresAt,
        });
        res.status(200).json({
            id: user.id,
            email: user.email,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
            isChirpyRed: user.isChirpyRed,
            token,
            refreshToken,
        });
    }
    catch (err) {
        next(err);
    }
}
/*-------------------------Handle Refresh JWT--------------------*/
async function handlerRefresh(req, res, next) {
    try {
        const token = getBearerToken(req);
        const record = await getRefreshToken(token);
        if (!record ||
            record.revokedAt ||
            record.expiresAt < new Date()) {
            throw new UnauthorizedError("invalid refresh token");
        }
        const accessToken = makeJWT(record.userId, 60 * 60, config.jwt.secret);
        res.status(200).json({
            token: accessToken,
        });
    }
    catch (err) {
        next(err);
    }
}
/*-------------------------Revok-----------------------*/
async function handlerRevoke(req, res, next) {
    try {
        const token = getBearerToken(req);
        await revokeRefreshToken(token);
        res.status(204).send();
    }
    catch (err) {
        next(err);
    }
}
/*------------------Update User----------------------------*/
async function handlerUpdateUser(req, res, next) {
    try {
        // 1️⃣ Get the access token
        const token = getBearerToken(req); // throws 401 if missing/invalid
        const userId = validateJWT(token, config.jwt.secret); // throws 401 if invalid
        // 2️⃣ Get new email & password
        const { email, password } = req.body;
        if (typeof email !== "string" || typeof password !== "string") {
            throw new BadRequestError("Email and password are required");
        }
        // 3️⃣ Hash the new password
        const hashedPassword = await hashPassword(password);
        // 4️⃣ Update the user in the DB
        const updatedUser = await updateUser(userId, email, hashedPassword);
        if (!updatedUser) {
            throw new NotFoundError("User not found");
        }
        // 5️⃣ Return updated user without password
        res.status(200).json({
            id: updatedUser.id,
            email: updatedUser.email,
            createdAt: updatedUser.createdAt,
            updatedAt: updatedUser.updatedAt,
            isChirpyRed: updatedUser.isChirpyRed,
        });
    }
    catch (err) {
        next(err);
    }
}
/*----------------------------Delete Chirp-----------------------*/
async function handlerDeleteChirp(req, res, next) {
    try {
        // 1️⃣ Get the access token
        const token = getBearerToken(req); // throws if missing
        const userId = validateJWT(token, config.jwt.secret); // throws if invalid
        // 2️⃣ Get chirpId from URL
        const chirpId = Array.isArray(req.params.chirpId)
            ? req.params.chirpId[0]
            : req.params.chirpId;
        // 3️⃣ Try to delete
        const deletedChirp = await deleteChirpById(chirpId, userId);
        if (!deletedChirp) {
            // Check if chirp exists at all
            const chirpExists = await getChirpById(chirpId);
            if (!chirpExists) {
                throw new NotFoundError("Chirp not found");
            }
            else {
                throw new ForbiddenError("You are not authorized to delete this chirp");
            }
        }
        // 4️⃣ Success
        res.status(204).send(); // No content
    }
    catch (err) {
        next(err);
    }
}
/*----------------------Handle Polka Webhook-----------------*/
async function handlerPolkaWebhook(req, res, next) {
    try {
        // 🔐 1️⃣ Validate API key first
        const apiKey = getAPIKey(req);
        if (apiKey !== config.api.polkaKey) {
            throw new UnauthorizedError("Invalid API key");
        }
        const { event, data } = req.body;
        // 2️⃣ Ignore irrelevant events
        if (event !== "user.upgraded") {
            return res.status(204).send();
        }
        const userId = data?.userId;
        if (typeof userId !== "string") {
            throw new BadRequestError("Invalid webhook payload");
        }
        const user = await upgradeUserToChirpyRed(userId);
        if (!user) {
            throw new NotFoundError("User not found");
        }
        return res.status(204).send();
    }
    catch (err) {
        next(err);
    }
}
/* ---------------- Register Middleware & Routes ---------------- */
// Metrics middleware must run BEFORE static
app.use("/app", middlewareMetricsInc);
app.use(middlewareLogResponses);
app.use("/app", express.static("./src/app"));
app.get("/api/healthz", handlerReadiness);
app.get("/admin/metrics", handlerMetrics);
app.post("/admin/reset", handlerReset);
app.post("/api/chirps", handlerCreateChirp);
app.post("/api/users", handlerCreateUser);
app.get("/api/chirps", handlerGetAllChirps);
app.get("/api/chirps/:chirpId", handlerGetChirpById);
app.post("/api/refresh", handlerRefresh);
app.post("/api/revoke", handlerRevoke);
app.put("/api/users", handlerUpdateUser);
app.post("/api/login", handlerLogin);
app.delete("/api/chirps/:chirpId", handlerDeleteChirp);
app.post("/api/polka/webhooks", handlerPolkaWebhook);
app.use(errorHandler);
app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
