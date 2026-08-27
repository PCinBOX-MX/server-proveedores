"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.catalogCacheTtlSec = catalogCacheTtlSec;
exports.searchIndexCacheTtlSec = searchIndexCacheTtlSec;
exports.productDetailCacheTtlSec = productDetailCacheTtlSec;
exports.reviewsCacheTtlSec = reviewsCacheTtlSec;
exports.buildCacheKey = buildCacheKey;
exports.cacheGetJson = cacheGetJson;
exports.cacheSetJson = cacheSetJson;
exports.cacheDel = cacheDel;
exports.cacheDelByPrefix = cacheDelByPrefix;
exports.cacheSetNx = cacheSetNx;
const crypto_1 = require("crypto");
const redis_client_1 = require("./redis.client");
function catalogCacheTtlSec() {
    const parsed = Number(process.env.CATALOG_CACHE_TTL_SEC || 60);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}
function searchIndexCacheTtlSec() {
    const parsed = Number(process.env.SEARCH_INDEX_CACHE_TTL_SEC || 1800);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1800;
}
function productDetailCacheTtlSec() {
    const parsed = Number(process.env.PRODUCT_DETAIL_CACHE_TTL_SEC || 45);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 45;
}
function reviewsCacheTtlSec() {
    const parsed = Number(process.env.REVIEWS_CACHE_TTL_SEC || 120);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 120;
}
function buildCacheKey(parts) {
    const raw = parts.map((part) => String(part ?? "")).join("|");
    const hash = (0, crypto_1.createHash)("sha1").update(raw).digest("hex").slice(0, 16);
    return `cache:${hash}`;
}
async function cacheGetJson(key) {
    try {
        const redis = await (0, redis_client_1.ensureRedisConnected)();
        if (!redis)
            return null;
        const raw = await redis.get(key);
        if (!raw)
            return null;
        return JSON.parse(raw);
    }
    catch (error) {
        console.warn(`[cache] get miss/error ${key}:`, error instanceof Error ? error.message : error);
        return null;
    }
}
async function cacheSetJson(key, value, ttlSec = catalogCacheTtlSec()) {
    try {
        const redis = await (0, redis_client_1.ensureRedisConnected)();
        if (!redis)
            return;
        await redis.set(key, JSON.stringify(value), "EX", ttlSec);
    }
    catch (error) {
        console.warn(`[cache] set error ${key}:`, error instanceof Error ? error.message : error);
    }
}
async function cacheDel(key) {
    try {
        const redis = await (0, redis_client_1.ensureRedisConnected)();
        if (!redis)
            return;
        await redis.del(key);
    }
    catch (error) {
        console.warn(`[cache] del error ${key}:`, error instanceof Error ? error.message : error);
    }
}
async function cacheDelByPrefix(prefix) {
    try {
        const redis = await (0, redis_client_1.ensureRedisConnected)();
        if (!redis)
            return;
        let cursor = "0";
        do {
            const [next, keys] = await redis.scan(cursor, "MATCH", `${prefix}*`, "COUNT", 100);
            cursor = next;
            if (keys.length > 0) {
                await redis.del(...keys);
            }
        } while (cursor !== "0");
    }
    catch (error) {
        console.warn(`[cache] del prefix error ${prefix}:`, error instanceof Error ? error.message : error);
    }
}
/** SET key value NX EX — true si se adquirió el lock/dedup. */
async function cacheSetNx(key, value, ttlSec) {
    try {
        const redis = await (0, redis_client_1.ensureRedisConnected)();
        if (!redis)
            return false;
        const result = await redis.set(key, value, "EX", ttlSec, "NX");
        return result === "OK";
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=cache.util.js.map