"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CACHE_KEYS = exports.CATALOG_VISIBLE_PROVIDER_IDS = void 0;
exports.getSearchIndexProducts = getSearchIndexProducts;
exports.getCachedJson = getCachedJson;
exports.invalidateCatalogCache = invalidateCatalogCache;
const core_1 = require("@pcinbox/core");
const prismaClient_1 = require("../db/prismaClient");
const branches_constants_1 = require("../constants/branches.constants");
const techsmart_constants_1 = require("../constants/techsmart.constants");
const cache_util_1 = require("../infra/redis/cache.util");
exports.CATALOG_VISIBLE_PROVIDER_IDS = [
    core_1.PCINBOX_PROVIDER_ID,
    techsmart_constants_1.TECHSMART_PROVIDER_ID,
    branches_constants_1.DICOTECH_PROVIDER_ID,
];
exports.CACHE_KEYS = {
    searchIndex: "catalog:search-index:v1",
    allProductsPrefix: "catalog:all:",
    categoryProductsPrefix: "catalog:category:",
    categories: "catalog:categories:all",
    marcas: "catalog:marcas:all",
    productPrefix: "catalog:product:",
    productReviewsPrefix: "catalog:reviews:",
    softwareLicensesPrefix: "catalog:software:",
};
let memSearchIndex = [];
let memSearchIndexAt = 0;
function bigIntToNumber(value) {
    if (typeof value === "bigint")
        return Number(value);
    if (Array.isArray(value))
        return value.map(bigIntToNumber);
    if (value && typeof value === "object") {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [
            k,
            bigIntToNumber(v),
        ]));
    }
    return value;
}
async function loadSearchIndexFromDb() {
    const products = await prismaClient_1.prisma.products.findMany({
        where: {
            active: 1,
            stock: { gt: 0 },
            providerId: { in: [...exports.CATALOG_VISIBLE_PROVIDER_IDS] },
            OR: [{ isPC: 0 }, { isPC: null }],
        },
        include: { marca: true, categories: true },
    });
    return bigIntToNumber(products).map((product) => ({
        ...product,
        idProduct: Number(product.idProduct),
        categoryId: product.categoryId ? Number(product.categoryId) : null,
        providerId: Number(product.providerId),
        nameMarca: product.marca?.name ?? null,
        nameCategory: product.categories?.name ?? null,
        searchString: `${product.name} ${product.marca?.name ?? ""} ${product.categories?.name ?? ""} ${product.sku ?? ""} ${product.upc ?? ""} ${product.idProductExt ?? ""}`.toLowerCase(),
    }));
}
function isMemSearchIndexFresh() {
    const ttlMs = (0, cache_util_1.searchIndexCacheTtlSec)() * 1000;
    return memSearchIndex.length > 0 && Date.now() - memSearchIndexAt < ttlMs;
}
/** Índice de búsqueda difusa — Redis compartido + fallback memoria por proceso. */
async function getSearchIndexProducts() {
    const cached = await (0, cache_util_1.cacheGetJson)(exports.CACHE_KEYS.searchIndex);
    if (cached?.length) {
        memSearchIndex = cached;
        memSearchIndexAt = Date.now();
        return cached;
    }
    if (isMemSearchIndexFresh()) {
        return memSearchIndex;
    }
    const rows = await loadSearchIndexFromDb();
    memSearchIndex = rows;
    memSearchIndexAt = Date.now();
    void (0, cache_util_1.cacheSetJson)(exports.CACHE_KEYS.searchIndex, rows, (0, cache_util_1.searchIndexCacheTtlSec)());
    return rows;
}
async function getCachedJson(key, loader, ttlSec) {
    const cached = await (0, cache_util_1.cacheGetJson)(key);
    if (cached != null)
        return cached;
    const value = await loader();
    void (0, cache_util_1.cacheSetJson)(key, value, ttlSec);
    return value;
}
async function invalidateCatalogCache(options) {
    memSearchIndex = [];
    memSearchIndexAt = 0;
    await Promise.all([
        (0, cache_util_1.cacheDel)(exports.CACHE_KEYS.searchIndex),
        (0, cache_util_1.cacheDel)(exports.CACHE_KEYS.categories),
        (0, cache_util_1.cacheDel)(exports.CACHE_KEYS.marcas),
        (0, cache_util_1.cacheDelByPrefix)(exports.CACHE_KEYS.allProductsPrefix),
        (0, cache_util_1.cacheDelByPrefix)(exports.CACHE_KEYS.categoryProductsPrefix),
        (0, cache_util_1.cacheDelByPrefix)(exports.CACHE_KEYS.productPrefix),
        (0, cache_util_1.cacheDelByPrefix)(exports.CACHE_KEYS.productReviewsPrefix),
        (0, cache_util_1.cacheDelByPrefix)(exports.CACHE_KEYS.softwareLicensesPrefix),
        options?.productId != null
            ? (0, cache_util_1.cacheDel)(`${exports.CACHE_KEYS.productPrefix}${options.productId}`)
            : Promise.resolve(),
    ]);
}
//# sourceMappingURL=catalog-cache.service.js.map