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
 * Consultas manuales (admin) leen Redis/memoria.
 * El FTP solo se toca en warm horario o refresh forzado.
 * DicoTech actualiza productos.xml en el :55 → warm al :00.
 */
const TTL_MS = Number(process.env.FTP_CATALOG_TTL_MS || 60 * 60 * 1000);
/** Redis un poco más largo que el warm horario, por si un ciclo falla. */
const REDIS_TTL_SEC = Number(process.env.FTP_CATALOG_REDIS_TTL_SEC || 7200);

const REDIS_KEYS = {
  techsmart: "ftp:catalog:techsmart",
  dicotech: "ftp:catalog:dicotech",
} as const;

type CacheEntry<T> = {
  at: number;
  items: T[];
  warmInflight?: Promise<T[]>;
};

const techSmartCache: CacheEntry<ProductsTechSmartI> = {
  at: 0,
  items: [],
};
const dicotechCache: CacheEntry<ProductsDicoTechI> = {
  at: 0,
  items: [],
};

function withinTtl(ts: number): boolean {
  return ts > 0 && Date.now() - ts < TTL_MS;
}

/**
 * Lectura para el admin: Redis → memoria.
 * Nunca abre FTP en el request HTTP (evita 504 y bans).
 */
async function getCachedOnly<T>(
  cache: CacheEntry<T>,
  redisKey: string,
): Promise<T[]> {
  if (withinTtl(cache.at) && cache.items.length > 0) {
    return cache.items;
  }

  const redisCached = await cacheGetJson<T[]>(redisKey);
  if (redisCached?.length) {
    cache.items = redisCached;
    cache.at = Date.now();
    return redisCached;
  }

  // Stale en memoria si existe (mejor que ir al FTP en cada click).
  if (cache.items.length > 0) {
    return cache.items;
  }

  console.warn(
    `[ftp-cache] ${redisKey}: sin datos en Redis/memoria; admin verá solo BD hasta el próximo warm FTP`,
  );
  return [];
}

async function warmOne<T>(
  cache: CacheEntry<T>,
  redisKey: string,
  loader: () => Promise<T[]>,
  label: string,
): Promise<{ ok: boolean; count: number; error?: string }> {
  if (cache.warmInflight) {
    try {
      const items = await cache.warmInflight;
      return { ok: true, count: items.length };
    } catch (error) {
      return {
        ok: false,
        count: cache.items.length,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  cache.warmInflight = (async () => {
    try {
      console.log(`[ftp-cache] warm ${label}: descargando FTP...`);
      const items = await loader();
      cache.items = items;
      cache.at = Date.now();
      await cacheSetJson(redisKey, items, REDIS_TTL_SEC);
      console.log(
        `[ftp-cache] warm ${label}: OK ${items.length} items → Redis (${REDIS_TTL_SEC}s)`,
      );
      return items;
    } finally {
      delete cache.warmInflight;
    }
  })();

  try {
    const items = await cache.warmInflight;
    return { ok: true, count: items.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[ftp-cache] warm ${label} falló:`, message);
    return { ok: false, count: cache.items.length, error: message };
  }
}

export function getTechSmartFtpCatalogCached(): Promise<ProductsTechSmartI[]> {
  return getCachedOnly(techSmartCache, REDIS_KEYS.techsmart);
}

export function getDicotechFtpCatalogCached(): Promise<ProductsDicoTechI[]> {
  return getCachedOnly(dicotechCache, REDIS_KEYS.dicotech);
}

/** Descarga FTP → Redis/memoria. Usar solo en cron horario o refresh manual. */
export async function warmFtpCatalogCache(providerId?: 2 | 3 | number): Promise<{
  techsmart?: { ok: boolean; count: number; error?: string };
  dicotech?: { ok: boolean; count: number; error?: string };
}> {
  const result: {
    techsmart?: { ok: boolean; count: number; error?: string };
    dicotech?: { ok: boolean; count: number; error?: string };
  } = {};

  const doTech = providerId == null || providerId === 2;
  const doDico = providerId == null || providerId === 3;

  if (doTech) {
    result.techsmart = await warmOne(
      techSmartCache,
      REDIS_KEYS.techsmart,
      fetchTechSmartFtpCatalog,
      "TechSmart",
    );
  }

  if (doDico) {
    result.dicotech = await warmOne(
      dicotechCache,
      REDIS_KEYS.dicotech,
      fetchDicotechFtpCatalog,
      "DicoTech",
    );
  }

  return result;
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

/**
 * Programa warm FTP al minuto :05 de cada hora.
 * El cron_dico_y_tech baja al :00; así no compiten por la misma sesión FTP.
 */
export function startFtpCatalogWarmScheduler(): void {
  const enabled = process.env.FTP_CATALOG_WARM_ENABLED !== "0";
  if (!enabled) {
    console.log("[ftp-cache] warm horario deshabilitado (FTP_CATALOG_WARM_ENABLED=0)");
    return;
  }

  const msToNextWarm = () => {
    const now = new Date();
    const next = new Date(now);
    next.setSeconds(0, 0);
    next.setMinutes(5);
    if (next.getTime() <= now.getTime()) {
      next.setHours(next.getHours() + 1);
    }
    return next.getTime() - now.getTime();
  };

  const run = () => {
    void warmFtpCatalogCache().catch((error) => {
      console.warn("[ftp-cache] warm horario error:", error);
    });
  };

  // Primer warm diferido al arrancar (llena Redis para el admin).
  setTimeout(() => {
    console.log("[ftp-cache] warm inicial al arrancar...");
    run();
  }, 15_000);

  setTimeout(() => {
    run();
    setInterval(run, 60 * 60 * 1000);
  }, msToNextWarm());

  console.log(
    `[ftp-cache] warm horario :05 programado (próximo en ${Math.round(msToNextWarm() / 1000)}s)`,
  );
}
