import { createHash } from "crypto";
import { ensureRedisConnected } from "./redis.client";

export function catalogCacheTtlSec(): number {
  const parsed = Number(process.env.CATALOG_CACHE_TTL_SEC || 60);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

export function searchIndexCacheTtlSec(): number {
  const parsed = Number(process.env.SEARCH_INDEX_CACHE_TTL_SEC || 1800);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1800;
}

export function productDetailCacheTtlSec(): number {
  const parsed = Number(process.env.PRODUCT_DETAIL_CACHE_TTL_SEC || 45);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 45;
}

export function reviewsCacheTtlSec(): number {
  const parsed = Number(process.env.REVIEWS_CACHE_TTL_SEC || 120);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 120;
}

export function buildCacheKey(
  parts: Array<string | number | boolean | null | undefined>,
): string {
  const raw = parts.map((part) => String(part ?? "")).join("|");
  const hash = createHash("sha1").update(raw).digest("hex").slice(0, 16);
  return `cache:${hash}`;
}

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  try {
    const redis = await ensureRedisConnected();
    if (!redis) return null;
    const raw = await redis.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (error) {
    console.warn(
      `[cache] get miss/error ${key}:`,
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

export async function cacheSetJson(
  key: string,
  value: unknown,
  ttlSec = catalogCacheTtlSec(),
): Promise<void> {
  try {
    const redis = await ensureRedisConnected();
    if (!redis) return;
    await redis.set(key, JSON.stringify(value), "EX", ttlSec);
  } catch (error) {
    console.warn(
      `[cache] set error ${key}:`,
      error instanceof Error ? error.message : error,
    );
  }
}

export async function cacheDel(key: string): Promise<void> {
  try {
    const redis = await ensureRedisConnected();
    if (!redis) return;
    await redis.del(key);
  } catch (error) {
    console.warn(
      `[cache] del error ${key}:`,
      error instanceof Error ? error.message : error,
    );
  }
}

export async function cacheDelByPrefix(prefix: string): Promise<void> {
  try {
    const redis = await ensureRedisConnected();
    if (!redis) return;

    let cursor = "0";
    do {
      const [next, keys] = await redis.scan(
        cursor,
        "MATCH",
        `${prefix}*`,
        "COUNT",
        100,
      );
      cursor = next;
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } while (cursor !== "0");
  } catch (error) {
    console.warn(
      `[cache] del prefix error ${prefix}:`,
      error instanceof Error ? error.message : error,
    );
  }
}

/** SET key value NX EX — true si se adquirió el lock/dedup. */
export async function cacheSetNx(
  key: string,
  value: string,
  ttlSec: number,
): Promise<boolean> {
  try {
    const redis = await ensureRedisConnected();
    if (!redis) return false;
    const result = await redis.set(key, value, "EX", ttlSec, "NX");
    return result === "OK";
  } catch {
    return false;
  }
}
