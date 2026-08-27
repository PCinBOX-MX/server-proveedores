import { PCINBOX_PROVIDER_ID } from "@pcinbox/core";
import { Prisma } from "../../generated/prisma";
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
  categoryProductsPrefix: "catalog:category:",
  categories: "catalog:categories:all",
  marcas: "catalog:marcas:all",
  productPrefix: "catalog:product:",
  productReviewsPrefix: "catalog:reviews:",
  softwareLicensesPrefix: "catalog:software:",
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
  if (value instanceof Date) return value;
  // Prisma Decimal → number (si no, Object.entries lo rompe a {s,e,d} → $NaN en el cliente)
  if (value instanceof Prisma.Decimal) return value.toNumber();
  if (Array.isArray(value)) return value.map(bigIntToNumber);
  if (value && typeof value === "object") {
    // Decimal-like ya deshidratado / serializado raro
    const maybe = value as { s?: unknown; e?: unknown; d?: unknown; toNumber?: () => number };
    if (
      typeof maybe.toNumber === "function" ||
      (typeof maybe.s === "number" &&
        typeof maybe.e === "number" &&
        Array.isArray(maybe.d))
    ) {
      const n = Number(String(value));
      return Number.isFinite(n) ? n : 0;
    }
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        bigIntToNumber(v),
      ]),
    );
  }
  return value;
}

function toMoneyNumber(value: unknown): number {
  if (value instanceof Prisma.Decimal) return value.toNumber();
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }
  if (value && typeof value === "object") {
    const maybe = value as { toNumber?: () => number; s?: number; e?: number; d?: number[] };
    if (typeof maybe.toNumber === "function") {
      const n = maybe.toNumber();
      return Number.isFinite(n) ? n : 0;
    }
    // Decimal.js serializado como { s, e, d }
    if (
      typeof maybe.s === "number" &&
      typeof maybe.e === "number" &&
      Array.isArray(maybe.d)
    ) {
      try {
        return new Prisma.Decimal(value as any).toNumber();
      } catch {
        return 0;
      }
    }
  }
  return 0;
}

function isBrokenMoneyValue(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "number") return !Number.isFinite(value);
  if (typeof value === "string") return !Number.isFinite(Number(value));
  if (typeof value === "object") return true; // {s,e,d} u otro objeto
  return true;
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
    price: toMoneyNumber(product.price),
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
    const sampleBroken = cached
      .slice(0, 30)
      .some((row) => isBrokenMoneyValue(row.price));

    if (sampleBroken) {
      // Cache anterior con Decimal mal serializado → regenerar desde BD
      await cacheDel(CACHE_KEYS.searchIndex);
    } else {
      const normalized = normalizeSearchIndexRows(cached);
      memSearchIndex = normalized;
      memSearchIndexAt = Date.now();
      return normalized;
    }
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

function normalizeSearchIndexRows(rows: SearchIndexRow[]): SearchIndexRow[] {
  return rows.map((row) => ({
    ...row,
    idProduct: Number(row.idProduct),
    price: toMoneyNumber(row.price),
    stock: Number(row.stock) || 0,
    categoryId: row.categoryId != null ? Number(row.categoryId) : null,
    marcaId: row.marcaId != null ? Number(row.marcaId) : null,
    providerId: Number(row.providerId),
  }));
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
    cacheDelByPrefix(CACHE_KEYS.categoryProductsPrefix),
    cacheDelByPrefix(CACHE_KEYS.productPrefix),
    cacheDelByPrefix(CACHE_KEYS.productReviewsPrefix),
    cacheDelByPrefix(CACHE_KEYS.softwareLicensesPrefix),
    options?.productId != null
      ? cacheDel(`${CACHE_KEYS.productPrefix}${options.productId}`)
      : Promise.resolve(),
  ]);
}
