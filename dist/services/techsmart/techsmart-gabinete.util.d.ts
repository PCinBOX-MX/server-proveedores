type ProductLike = {
    name: string;
    sku?: string | null;
    description?: string | null;
    providerId?: bigint | number | null;
    categories?: {
        name?: string | null;
    } | null;
};
export declare function isGabineteByCatalog(product: ProductLike): boolean;
/** Solo gabinetes del proveedor TechSmart (providerId 2). */
export declare function isTechSmartGabineteProduct(product: ProductLike): boolean;
export declare function countTechSmartGabineteUnits(products: ReadonlyArray<ProductLike & {
    quantity?: number | null;
}>): number;
export {};
//# sourceMappingURL=techsmart-gabinete.util.d.ts.map