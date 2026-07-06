export type CatalogSyncStats = {
    providerId: number;
    tipoCambio: number | null;
    catalogRows: number;
    providersUpdated: number;
    providersSkipped: number;
    productsUpdated: number;
    productsSkipped: number;
    branchStockUpdated: number;
    errors: string[];
};
export declare function recalculateProviderCatalog(providerId: number, tipoCambio?: number): Promise<CatalogSyncStats>;
export declare function recalculateAllProviderCatalogs(): Promise<CatalogSyncStats[]>;
//# sourceMappingURL=catalog-sync.service.d.ts.map