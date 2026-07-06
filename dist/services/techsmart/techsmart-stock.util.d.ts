import { TechSmartExistenciaProducto } from "../../interfaces/providers/techsmart.interface";
export declare function formatTechSmartWsMessage(msg: unknown): string;
export declare function mapBranchNameToCveSucursal(branchName?: string | null): string;
export declare function readTechSmartWsStockBySucursal(existencia: TechSmartExistenciaProducto, cveSucursal?: string | null): number;
export declare function resolveTechSmartCveSucursalFromStoreId(storeId?: number | string | bigint | null): Promise<string>;
export declare function shouldUseTechSmartDbStockFallback(error: unknown): boolean;
export declare function resolveTechSmartDbStock(idProduct: number, storeId?: number | string | bigint | null, cveSucursal?: string | null): Promise<number | null>;
export declare function isTechSmartInsufficientStockMessage(message: string): boolean;
export declare function isTechSmartWsCatalogMissMessage(message: string): boolean;
export declare function shouldUseStrictTechSmartWsStock(): boolean;
export declare function isTechSmartLocalDbFallbackEnabled(): boolean;
export declare function isTechSmartLocalPedidoBypassEnabled(): boolean;
export declare function isTechSmartLocalPedidoBypassError(error: unknown): boolean;
//# sourceMappingURL=techsmart-stock.util.d.ts.map