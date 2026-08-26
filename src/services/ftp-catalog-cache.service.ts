import {
  ProductsDicoTechI,
  ProductsTechSmartI,
} from "../interfaces/providers/products.interface";
import {
  cacheDel,
  cacheGetJson,
  cacheSetJson,
} from "../infra/redis/cache.util";
import {
  fetchDicotechFtpCatalog,
  fetchTechSmartFtpCatalog,
} from "./ftp-catalog.service";

const TTL_MS = 10 * 60 * 1000;
const REDIS_TTL_SEC = 600;

const REDIS_KEYS = {
  techsmart: "ftp:catalog:techsmart",
  dicotech: "ftp:catalog:dicotech",
} as const;

type CacheEntry<T> = {
  at: number;
  items: T[];
  inflight?: Promise<T[]>;
};

const techSmartCache: CacheEntry<ProductsTechSmartI> = {
  at: 0,
  items: [],
};
const dicotechCache: CacheEntry<ProductsDicoTechI> = {
  at: 0,
  items: [],
};

async function getOrLoad<T>(
  cache: CacheEntry<T>,
  redisKey: string,
  loader: () => Promise<T[]>,
): Promise<T[]> {
  const redisCached = await cacheGetJson<T[]>(redisKey);
  if (redisCached?.length) {
    cache.items = redisCached;
    cache.at = Date.now();
    return redisCached;
  }

  const fresh = Date.now() - cache.at < TTL_MS && cache.items.length > 0;
  if (fresh) return cache.items;

  if (cache.inflight) return cache.inflight;

  cache.inflight = (async () => {
    try {
      const items = await loader();
      cache.items = items;
      cache.at = Date.now();
      void cacheSetJson(redisKey, items, REDIS_TTL_SEC);
      return items;
    } finally {
      delete cache.inflight;
    }
  })();

  return cache.inflight;
}

export function getTechSmartFtpCatalogCached(): Promise<ProductsTechSmartI[]> {
  return getOrLoad(
    techSmartCache,
    REDIS_KEYS.techsmart,
    fetchTechSmartFtpCatalog,
  );
}

export function getDicotechFtpCatalogCached(): Promise<ProductsDicoTechI[]> {
  return getOrLoad(
    dicotechCache,
    REDIS_KEYS.dicotech,
    fetchDicotechFtpCatalog,
  );
}

export function invalidateFtpCatalogCache(providerId?: number): void {
  if (providerId == null || providerId === 2) {
    techSmartCache.at = 0;
    techSmartCache.items = [];
    void cacheDel(REDIS_KEYS.techsmart);
  }
  if (providerId == null || providerId === 3) {
    dicotechCache.at = 0;
    dicotechCache.items = [];
    void cacheDel(REDIS_KEYS.dicotech);
  }
}
