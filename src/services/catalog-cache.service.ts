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
  catalogCacheTtlSec,
  searchIndexCacheTtlSec,
} from "../infra/redis/cache.util";
import {
  buildInvertedIndex,
  type InvertedIndex,
} from "./inverted-index.service";

export const CATALOG_VISIBLE_PROVIDER_IDS = [
  PCINBOX_PROVIDER_ID,
  TECHSMART_PROVIDER_ID,
  DICOTECH_PROVIDER_ID,
] as const;

export const CACHE_KEYS = {
  searchIndex: "catalog:search-index:v4",
  allProductsPrefix: "catalog:all:",
  categoryProductsPrefix: "catalog:category:",
  categories: "catalog:categories:all",
  marcas: "catalog:marcas:all",
  productPrefix: "catalog:product:",
  productReviewsPrefix: "catalog:reviews:",
  softwareLicensesPrefix: "catalog:software:",
  branchesPrefix: "catalog:branches:",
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
  active: number;
  nameMarca: string | null;
  nameCategory: string | null;
  imageUrl?: unknown;
  marca?: { name?: string | null } | null;
  categories?: { name?: string | null } | null;
};

let memSearchIndex: SearchIndexRow[] = [];
let memSearchIndexAt = 0;
let memInverted: InvertedIndex<SearchIndexRow> | null = null;
let loadGeneration = 0;
let loading: Promise<SearchIndexRow[]> | null = null;
let loadingGeneration = -1;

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
      providerId: { in: [...CATALOG_VISIBLE_PROVIDER_IDS] },
      // Incluye PCs armadas PCinBOX (isPC=1): mismo trato que providers 2/3.
      // Stock en products (provider 1) o product_stock (2/3).
      OR: [
        { stock: { gt: 0 } },
        { product_stock: { some: { stock: { gt: 0 } } } },
      ],
    },
    include: {
      marca: true,
      categories: true,
      product_stock: { select: { stock: true } },
    },
  });

  return (bigIntToNumber(products) as any[])
    .map((product) => {
      const branchStock = (product.product_stock ?? []).reduce(
        (sum: number, row: { stock?: number | null }) =>
          sum + Number(row.stock ?? 0),
        0,
      );
      const productStock = Number(product.stock ?? 0);
      // Provider 1 solo usa products.stock; 2/3 pueden traer suma de sucursales.
      const effectiveStock = branchStock > 0 ? branchStock : productStock;

      return {
        ...product,
        idProduct: Number(product.idProduct),
        price: toMoneyNumber(product.price),
        stock: effectiveStock,
        active: Number(product.active ?? 1),
        categoryId: product.categoryId ? Number(product.categoryId) : null,
        providerId: Number(product.providerId),
        nameMarca: product.marca?.name ?? null,
        nameCategory: product.categories?.name ?? null,
        imageUrl: product.image_url ?? [],
        product_stock: undefined,
      };
    })
    .filter((product) => Number(product.stock) > 0 && Number(product.active) === 1);
}

function isMemSearchIndexFresh(): boolean {
  const ttlMs = searchIndexCacheTtlSec() * 1000;
  return (
    memInverted != null &&
    memSearchIndexAt > 0 &&
    Date.now() - memSearchIndexAt < ttlMs
  );
}

function rememberSearchIndex(rows: SearchIndexRow[]) {
  memSearchIndex = rows;
  memSearchIndexAt = Date.now();
  memInverted = buildInvertedIndex(rows);
}

async function loadSearchIndex(generation: number): Promise<SearchIndexRow[]> {
  const cached = await cacheGetJson<SearchIndexRow[]>(CACHE_KEYS.searchIndex);
  let rows: SearchIndexRow[] | null = null;

  if (cached?.length) {
    const sampleBroken = cached
      .slice(0, 30)
      .some((row) => isBrokenMoneyValue(row.price));
    if (sampleBroken) {
      await cacheDel(CACHE_KEYS.searchIndex);
    } else {
      rows = normalizeSearchIndexRows(cached);
    }
  }

  if (!rows) {
    rows = await loadSearchIndexFromDb();
    void cacheSetJson(CACHE_KEYS.searchIndex, rows, searchIndexCacheTtlSec());
  }

  if (generation !== loadGeneration) return memSearchIndex;
  rememberSearchIndex(rows);
  return rows;
}

/**
 * Catálogo en memoria de este proceso. Redis solo se lee al armar el índice,
 * no en cada búsqueda.
 */
export async function getSearchIndexProducts(): Promise<SearchIndexRow[]> {
  for (;;) {
    if (isMemSearchIndexFresh()) return memSearchIndex;

    const generation = loadGeneration;
    if (!loading || loadingGeneration !== generation) {
      loadingGeneration = generation;
      loading = loadSearchIndex(generation).finally(() => {
        if (loadingGeneration === generation) loading = null;
      });
    }
    const rows = await loading;
    if (generation === loadGeneration) return rows;
  }
}

/** Índice invertido listo para consultar, compartido por todas las búsquedas. */
export async function getCatalogSearchIndex(): Promise<InvertedIndex<SearchIndexRow>> {
  await getSearchIndexProducts();
  if (!memInverted) rememberSearchIndex(memSearchIndex);
  return memInverted ?? buildInvertedIndex(memSearchIndex);
}

function normalizeSearchIndexRows(rows: SearchIndexRow[]): SearchIndexRow[] {
  return rows
    .map((row) => ({
      ...row,
      idProduct: Number(row.idProduct),
      price: toMoneyNumber(row.price),
      stock: Number(row.stock) || 0,
      active: Number((row as SearchIndexRow).active ?? 1),
      categoryId: row.categoryId != null ? Number(row.categoryId) : null,
      marcaId: row.marcaId != null ? Number(row.marcaId) : null,
      providerId: Number(row.providerId),
      imageUrl: (row as SearchIndexRow).imageUrl ?? (row as any).image_url ?? [],
    }))
    .filter((row) => Number(row.active) === 1 && Number(row.stock) > 0);
}

const sharedResponses = new Map<string, { at: number; value: unknown }>();
const sharedInflight = new Map<string, Promise<unknown>>();

/**
 * Una respuesta para todos los que piden lo mismo a la vez.
 * La primera la arma; las demás esperan esa, sin repetir la base ni Redis.
 */
export async function getSharedCatalogJson<T>(
  key: string,
  loader: () => Promise<T>,
  ttlSec?: number,
): Promise<T> {
  const ttlMs = (ttlSec ?? catalogCacheTtlSec()) * 1000;
  if (sharedResponses.size > 80) {
    const now = Date.now();
    for (const [entryKey, entry] of sharedResponses) {
      if (now - entry.at >= ttlMs) sharedResponses.delete(entryKey);
    }
  }
  const fresh = sharedResponses.get(key);
  if (fresh && Date.now() - fresh.at < ttlMs) return fresh.value as T;

  const pending = sharedInflight.get(key);
  if (pending) return pending as Promise<T>;

  const run = (async () => {
    const cached = await cacheGetJson<T>(key);
    if (cached != null) {
      sharedResponses.set(key, { at: Date.now(), value: cached });
      return cached;
    }
    const value = await loader();
    sharedResponses.set(key, { at: Date.now(), value });
    void cacheSetJson(key, value, ttlSec);
    return value;
  })().finally(() => {
    sharedInflight.delete(key);
  });

  sharedInflight.set(key, run);
  return run;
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
  loadGeneration += 1;
  memSearchIndex = [];
  memSearchIndexAt = 0;
  memInverted = null;
  sharedResponses.clear();
  sharedInflight.clear();

  await Promise.all([
    cacheDel(CACHE_KEYS.searchIndex),
    cacheDel(CACHE_KEYS.categories),
    cacheDel(CACHE_KEYS.marcas),
    cacheDelByPrefix(CACHE_KEYS.allProductsPrefix),
    cacheDelByPrefix(CACHE_KEYS.categoryProductsPrefix),
    cacheDelByPrefix(CACHE_KEYS.productPrefix),
    cacheDelByPrefix(CACHE_KEYS.productReviewsPrefix),
    cacheDelByPrefix(CACHE_KEYS.softwareLicensesPrefix),
    cacheDelByPrefix(CACHE_KEYS.branchesPrefix),
    options?.productId != null
      ? cacheDel(`${CACHE_KEYS.productPrefix}${options.productId}`)
      : Promise.resolve(),
  ]);
}
