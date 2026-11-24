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

/**
 * Misma política que el cron: no re-descargar el XML en cada consulta manual.
 * Caché 1 h (DicoTech actualiza productos.xml en el :55).
 */
const TTL_MS = Number(process.env.FTP_CATALOG_TTL_MS || 60 * 60 * 1000);
const REDIS_TTL_SEC = Number(process.env.FTP_CATALOG_REDIS_TTL_SEC || 3600);
/** No esperar más que esto al FTP dentro de un request HTTP (evita 504). */
const LOADER_WAIT_MS = Number(process.env.FTP_CACHE_LOADER_WAIT_MS || 12_000);

const REDIS_KEYS = {
  techsmart: "ftp:catalog:techsmart",
  dicotech: "ftp:catalog:dicotech",
} as const;

type CacheEntry<T> = {
  at: number;
  items: T[];
  /** Último fallo FTP: evita martillar el servidor en cada click del admin. */
  failedAt?: number;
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

function withinTtl(ts: number | undefined): boolean {
  return typeof ts === "number" && ts > 0 && Date.now() - ts < TTL_MS;
}

async function getOrLoad<T>(
  cache: CacheEntry<T>,
  redisKey: string,
  loader: () => Promise<T[]>,
): Promise<T[]> {
  // 1) Memoria fresca: no tocar FTP.
  if (withinTtl(cache.at) && cache.items.length > 0) {
    return cache.items;
  }

  // 2) Fallo reciente: no reintentar FTP (mismo criterio horario).
  if (withinTtl(cache.failedAt)) {
    if (cache.items.length > 0) return cache.items;
    return [];
  }

  // 3) Redis.
  const redisCached = await cacheGetJson<T[]>(redisKey);
  if (redisCached?.length) {
    cache.items = redisCached;
    cache.at = Date.now();
    cache.failedAt = undefined;
    return redisCached;
  }

  // 4) Un solo intento FTP (dedupe inflight).
  if (!cache.inflight) {
    cache.inflight = (async () => {
      try {
        const items = await loader();
        cache.items = items;
        cache.at = Date.now();
        cache.failedAt = undefined;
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
    cache.failedAt = Date.now();
    if (cache.items.length > 0) {
      console.warn(
        `[ftp-cache] ${redisKey}: FTP falló; se usa caché stale (${cache.items.length} items)`,
        error,
      );
      return cache.items;
    }

    console.warn(
      `[ftp-cache] ${redisKey}: FTP no disponible; catálogo vacío (solo BD)`,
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
    techSmartCache.failedAt = undefined;
    void cacheDel(REDIS_KEYS.techsmart);
  }
  if (providerId == null || providerId === 3) {
    dicotechCache.at = 0;
    dicotechCache.items = [];
    dicotechCache.failedAt = undefined;
    void cacheDel(REDIS_KEYS.dicotech);
  }
}
