process.loadEnvFile();
function envOrThrow(key) {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Environment variable ${key} is not set`);
    }
    return value;
}
const migrationConfig = {
    migrationsFolder: "./src/db/migrations",
};
export const config = {
    api: {
        fileserverHits: 0,
        port: Number(envOrThrow("PORT")),
        platform: envOrThrow("PLATFORM"),
        polkaKey: envOrThrow("POLKA_KEY"), // ✅ Loaded from .env
    },
    db: {
        url: envOrThrow("DB_URL"),
        migrationConfig,
    },
    jwt: {
        secret: envOrThrow("JWT_SECRET"),
    },
};
