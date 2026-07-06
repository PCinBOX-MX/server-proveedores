type BranchStockRow = {
    idProductStock: bigint | number;
    productId: bigint | number;
    branchId: bigint | number;
    stock: number | null;
    branches: {
        idBranche: bigint | number;
        name: string | null;
        providerId: bigint | number;
        city?: string | null;
    };
};
export declare function ensureProviderBranches(providerId: number): Promise<void>;
/**
 * Alinea product_stock con products.stock cuando las sucursales locales están en 0
 * pero el agregado del producto sí tiene existencia (caso típico en local).
 */
export declare function reconcileProductBranchStock(productId: number, providerId: number, aggregateStock: number, branchStockHint?: Record<string, number>, options?: {
    forceBranchHint?: boolean;
}): Promise<BranchStockRow[]>;
export declare function mapProductStockForResponse(rows: BranchStockRow[], providerId: number): {
    idProductStock: number;
    branchId: number;
    productId: number;
    stock: number;
    branches: {
        idBranche: number;
        name: string | null;
        providerId: number;
        city: string | null | undefined;
    };
}[];
export declare function reconcileAllProviderProductsLocally(): Promise<{
    techsmart: number;
    dicotech: number;
}>;
export {};
//# sourceMappingURL=branch-stock.service.d.ts.map