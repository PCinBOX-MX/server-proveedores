export declare const CATALOG_VISIBLE_PROVIDER_IDS: readonly [1, 2, 3];
export declare const CACHE_KEYS: {
    readonly searchIndex: "catalog:search-index:v1";
    readonly allProductsPrefix: "catalog:all:";
    readonly categoryProductsPrefix: "catalog:category:";
    readonly categories: "catalog:categories:all";
    readonly marcas: "catalog:marcas:all";
    readonly productPrefix: "catalog:product:";
    readonly productReviewsPrefix: "catalog:reviews:";
    readonly softwareLicensesPrefix: "catalog:software:";
};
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
    marca?: {
        name?: string | null;
    } | null;
    categories?: {
        name?: string | null;
    } | null;
};
/** Índice de búsqueda difusa — Redis compartido + fallback memoria por proceso. */
export declare function getSearchIndexProducts(): Promise<SearchIndexRow[]>;
export declare function getCachedJson<T>(key: string, loader: () => Promise<T>, ttlSec?: number): Promise<T>;
export declare function invalidateCatalogCache(options?: {
    productId?: number;
}): Promise<void>;
//# sourceMappingURL=catalog-cache.service.d.ts.map