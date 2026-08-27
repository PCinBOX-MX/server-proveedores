"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTechSmartFtpCatalogCached = getTechSmartFtpCatalogCached;
exports.getDicotechFtpCatalogCached = getDicotechFtpCatalogCached;
exports.invalidateFtpCatalogCache = invalidateFtpCatalogCache;
const cache_util_1 = require("../infra/redis/cache.util");
const ftp_catalog_service_1 = require("./ftp-catalog.service");
const TTL_MS = 10 * 60 * 1000;
const REDIS_TTL_SEC = 600;
const REDIS_KEYS = {
    techsmart: "ftp:catalog:techsmart",
    dicotech: "ftp:catalog:dicotech",
};
const techSmartCache = {
    at: 0,
    items: [],
};
const dicotechCache = {
    at: 0,
    items: [],
};
async function getOrLoad(cache, redisKey, loader) {
    const redisCached = await (0, cache_util_1.cacheGetJson)(redisKey);
    if (redisCached?.length) {
        cache.items = redisCached;
        cache.at = Date.now();
        return redisCached;
    }
    const fresh = Date.now() - cache.at < TTL_MS && cache.items.length > 0;
    if (fresh)
        return cache.items;
    if (cache.inflight)
        return cache.inflight;
    cache.inflight = (async () => {
        try {
            const items = await loader();
            cache.items = items;
            cache.at = Date.now();
            void (0, cache_util_1.cacheSetJson)(redisKey, items, REDIS_TTL_SEC);
            return items;
        }
        finally {
            delete cache.inflight;
        }
    })();
    return cache.inflight;
}
function getTechSmartFtpCatalogCached() {
    return getOrLoad(techSmartCache, REDIS_KEYS.techsmart, ftp_catalog_service_1.fetchTechSmartFtpCatalog);
}
function getDicotechFtpCatalogCached() {
    return getOrLoad(dicotechCache, REDIS_KEYS.dicotech, ftp_catalog_service_1.fetchDicotechFtpCatalog);
}
function invalidateFtpCatalogCache(providerId) {
    if (providerId == null || providerId === 2) {
        techSmartCache.at = 0;
        techSmartCache.items = [];
        void (0, cache_util_1.cacheDel)(REDIS_KEYS.techsmart);
    }
    if (providerId == null || providerId === 3) {
        dicotechCache.at = 0;
        dicotechCache.items = [];
        void (0, cache_util_1.cacheDel)(REDIS_KEYS.dicotech);
    }
}
//# sourceMappingURL=ftp-catalog-cache.service.js.map