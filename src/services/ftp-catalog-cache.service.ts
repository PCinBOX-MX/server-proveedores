import {
  ProductsDicoTechI,
  ProductsTechSmartI,
} from "../interfaces/providers/products.interface";
import {
  fetchDicotechFtpCatalog,
  fetchTechSmartFtpCatalog,
} from "./ftp-catalog.service";

const TTL_MS = 10 * 60 * 1000; // 10 min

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
  loader: () => Promise<T[]>,
): Promise<T[]> {
  const fresh = Date.now() - cache.at < TTL_MS && cache.items.length > 0;
  if (fresh) return cache.items;

  if (cache.inflight) return cache.inflight;

  cache.inflight = (async () => {
    try {
      const items = await loader();
      cache.items = items;
      cache.at = Date.now();
      return items;
    } finally {
      delete cache.inflight;
    }
  })();

  return cache.inflight;
}

/** Catálogo TechSmart con caché en proceso (evita re-descargar FTP en cada página). */
export function getTechSmartFtpCatalogCached(): Promise<ProductsTechSmartI[]> {
  return getOrLoad(techSmartCache, fetchTechSmartFtpCatalog);
}

/** Catálogo Dicotech con caché en proceso. */
export function getDicotechFtpCatalogCached(): Promise<ProductsDicoTechI[]> {
  return getOrLoad(dicotechCache, fetchDicotechFtpCatalog);
}

export function invalidateFtpCatalogCache(providerId?: number): void {
  if (providerId == null || providerId === 2) {
    techSmartCache.at = 0;
    techSmartCache.items = [];
  }
  if (providerId == null || providerId === 3) {
    dicotechCache.at = 0;
    dicotechCache.items = [];
  }
}
