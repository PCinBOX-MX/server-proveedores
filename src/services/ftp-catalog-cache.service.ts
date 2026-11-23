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
/** No esperar más que esto al FTP dentro de un request HTTP (evita 504). */
const LOADER_WAIT_MS = Number(process.env.FTP_CACHE_LOADER_WAIT_MS || 15_000);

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

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} excedió ${ms}ms`));
    }, ms);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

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

  if (!cache.inflight) {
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
  }

  try {
    return await withTimeout(cache.inflight, LOADER_WAIT_MS, redisKey);
  } catch (error) {
    if (cache.items.length > 0) {
      console.warn(
        `[ftp-cache] ${redisKey}: FTP lento/falló; se usa caché en memoria (${cache.items.length} items)`,
        error,
      );
      return cache.items;
    }

    // Sin caché: devolver vacío para que el admin liste solo BD (evita 504/500).
    console.warn(
      `[ftp-cache] ${redisKey}: FTP no disponible y sin caché; se continúa con catálogo vacío`,
      error,
    );
    return [];
  }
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
