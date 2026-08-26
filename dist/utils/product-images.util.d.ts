export declare const MAX_PRODUCT_IMAGES = 5;
export declare function parseMaybeJson<T>(value: unknown, fallback: T): T;
export declare function productImagesFolder(providerId: number | string | bigint, productId: number | string | bigint): string;
export declare function normalizeKeptImageUrls(imageUrl: unknown): string[];
export declare function shouldUpdateProductImages(imageUrl: unknown, filesLength: number): boolean;
export declare function uploadProductImageFiles(files: Express.Multer.File[], providerId: number | string | bigint, productId: number | string | bigint): Promise<string[]>;
export declare function uploadProductImageFromUrls(urls: string[], providerId: number | string | bigint, productId: number | string | bigint): Promise<string[]>;
export declare function resolveProductImagesForAlta(params: {
    files?: Express.Multer.File[];
    imageUrlsBody: unknown;
    providerId: number | string | bigint;
    productId: number | string | bigint;
}): Promise<string[]>;
/**
 * Resuelve el nuevo image_url al editar.
 * Devuelve `undefined` si no hubo cambios de imágenes (no sobreescribir).
 */
export declare function resolveEditedProductImages(params: {
    imageUrl: unknown;
    files: Express.Multer.File[];
    providerId: number | string | bigint;
    productId: number | string | bigint;
}): Promise<string[] | undefined>;
//# sourceMappingURL=product-images.util.d.ts.map