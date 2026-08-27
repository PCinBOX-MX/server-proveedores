export declare function catalogCacheTtlSec(): number;
export declare function searchIndexCacheTtlSec(): number;
export declare function productDetailCacheTtlSec(): number;
export declare function reviewsCacheTtlSec(): number;
export declare function buildCacheKey(parts: Array<string | number | boolean | null | undefined>): string;
export declare function cacheGetJson<T>(key: string): Promise<T | null>;
export declare function cacheSetJson(key: string, value: unknown, ttlSec?: number): Promise<void>;
export declare function cacheDel(key: string): Promise<void>;
export declare function cacheDelByPrefix(prefix: string): Promise<void>;
/** SET key value NX EX — true si se adquirió el lock/dedup. */
export declare function cacheSetNx(key: string, value: string, ttlSec: number): Promise<boolean>;
//# sourceMappingURL=cache.util.d.ts.map