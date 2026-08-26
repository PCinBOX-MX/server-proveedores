"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTechSmartFtpCatalogCached = getTechSmartFtpCatalogCached;
exports.getDicotechFtpCatalogCached = getDicotechFtpCatalogCached;
exports.invalidateFtpCatalogCache = invalidateFtpCatalogCache;
const ftp_catalog_service_1 = require("./ftp-catalog.service");
const TTL_MS = 10 * 60 * 1000; // 10 min
const techSmartCache = {
    at: 0,
    items: [],
};
const dicotechCache = {
    at: 0,
    items: [],
};
async function getOrLoad(cache, loader) {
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
            return items;
        }
        finally {
            delete cache.inflight;
        }
    })();
    return cache.inflight;
}
/** Catálogo TechSmart con caché en proceso (evita re-descargar FTP en cada página). */
function getTechSmartFtpCatalogCached() {
    return getOrLoad(techSmartCache, ftp_catalog_service_1.fetchTechSmartFtpCatalog);
}
/** Catálogo Dicotech con caché en proceso. */
function getDicotechFtpCatalogCached() {
    return getOrLoad(dicotechCache, ftp_catalog_service_1.fetchDicotechFtpCatalog);
}
function invalidateFtpCatalogCache(providerId) {
    if (providerId == null || providerId === 2) {
        techSmartCache.at = 0;
        techSmartCache.items = [];
    }
    if (providerId == null || providerId === 3) {
        dicotechCache.at = 0;
        dicotechCache.items = [];
    }
}
//# sourceMappingURL=ftp-catalog-cache.service.js.map