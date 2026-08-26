import { PCINBOX_PROVIDER_ID } from "@pcinbox/core";
import { prisma } from "../db/prismaClient";
import { DICOTECH_PROVIDER_ID } from "../constants/branches.constants";
import { TECHSMART_PROVIDER_ID } from "../constants/techsmart.constants";
import {
  cacheDel,
  cacheDelByPrefix,
  cacheGetJson,
  cacheSetJson,
  searchIndexCacheTtlSec,
} from "../infra/redis/cache.util";

export const CATALOG_VISIBLE_PROVIDER_IDS = [
  PCINBOX_PROVIDER_ID,
  TECHSMART_PROVIDER_ID,
  DICOTECH_PROVIDER_ID,
] as const;

export const CACHE_KEYS = {
  searchIndex: "catalog:search-index:v1",
  allProductsPrefix: "catalog:all:",
  categories: "catalog:categories:all",
  marcas: "catalog:marcas:all",
  productPrefix: "catalog:product:",
} as const;

export type SearchIndexRow = {
  idProduct: number;
  idProductExt: string | null;
  name: string;
  description: string | null;
  price: unknown;
  stock: number;
  sku: string | null;
  upc: string | null;
  categoryId: number | null;
  marcaId: number | null;
  providerId: number;
  nameMarca: string | null;
  nameCategory: string | null;
  searchString: string;
  marca?: { name?: string | null } | null;
  categories?: { name?: string | null } | null;
};

let memSearchIndex: SearchIndexRow[] = [];
let memSearchIndexAt = 0;

function bigIntToNumber(value: unknown): unknown {
  if (typeof value === "bigint") return Number(value);
  if (Array.isArray(value)) return value.map(bigIntToNumber);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        bigIntToNumber(v),
      ]),
    );
  }
  return value;
}

async function loadSearchIndexFromDb(): Promise<SearchIndexRow[]> {
  const products = await prisma.products.findMany({
    where: {
      active: 1,
      stock: { gt: 0 },
      providerId: { in: [...CATALOG_VISIBLE_PROVIDER_IDS] },
      OR: [{ isPC: 0 }, { isPC: null }],
    },
    include: { marca: true, categories: true },
  });

  return (bigIntToNumber(products) as any[]).map((product) => ({
    ...product,
    idProduct: Number(product.idProduct),
    categoryId: product.categoryId ? Number(product.categoryId) : null,
    providerId: Number(product.providerId),
    nameMarca: product.marca?.name ?? null,
    nameCategory: product.categories?.name ?? null,
    searchString:
      `${product.name} ${product.marca?.name ?? ""} ${product.categories?.name ?? ""} ${product.sku ?? ""} ${product.upc ?? ""} ${product.idProductExt ?? ""}`.toLowerCase(),
  }));
}

function isMemSearchIndexFresh(): boolean {
  const ttlMs = searchIndexCacheTtlSec() * 1000;
  return memSearchIndex.length > 0 && Date.now() - memSearchIndexAt < ttlMs;
}

/** Índice de búsqueda difusa — Redis compartido + fallback memoria por proceso. */
export async function getSearchIndexProducts(): Promise<SearchIndexRow[]> {
  const cached = await cacheGetJson<SearchIndexRow[]>(CACHE_KEYS.searchIndex);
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
  void cacheSetJson(CACHE_KEYS.searchIndex, rows, searchIndexCacheTtlSec());
  return rows;
}

export async function getCachedJson<T>(
  key: string,
  loader: () => Promise<T>,
  ttlSec?: number,
): Promise<T> {
  const cached = await cacheGetJson<T>(key);
  if (cached != null) return cached;

  const value = await loader();
  void cacheSetJson(key, value, ttlSec);
  return value;
}

export async function invalidateCatalogCache(options?: {
  productId?: number;
}): Promise<void> {
  memSearchIndex = [];
  memSearchIndexAt = 0;

  await Promise.all([
    cacheDel(CACHE_KEYS.searchIndex),
    cacheDel(CACHE_KEYS.categories),
    cacheDel(CACHE_KEYS.marcas),
    cacheDelByPrefix(CACHE_KEYS.allProductsPrefix),
    cacheDelByPrefix(CACHE_KEYS.productPrefix),
    options?.productId != null
      ? cacheDel(`${CACHE_KEYS.productPrefix}${options.productId}`)
      : Promise.resolve(),
  ]);
}
