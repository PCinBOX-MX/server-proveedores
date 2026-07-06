export type TechSmartCheckoutItem = {
    idProduct: number;
    idProductExt?: string | null;
    quantity: number;
    providerId?: number | null;
    storeId?: number | string | bigint | null;
};
export type TechSmartStockValidationOptions = {
    /** Si true, exige stock real del WS (sin fallback a BD). Usar antes de fnGeneraPedidoTMM. */
    strictWsStock?: boolean;
    /** Si true, CDMX deshabilitada se remapea a GDL (pedidos admin). */
    remapDisabledBranches?: boolean;
};
export declare function validateTechSmartStockForCheckoutItems(items: TechSmartCheckoutItem[], options?: TechSmartStockValidationOptions): Promise<void>;
export declare function validateTechSmartStockForOrderSales(sales: Array<{
    quantity: number | null;
    shipments?: {
        storeId?: bigint | number | null;
    } | null;
    products: {
        idProduct: bigint | number;
        idProductExt: string | null;
        providerId: bigint | number;
    };
}>, options?: TechSmartStockValidationOptions): Promise<void>;
//# sourceMappingURL=stock-validation.service.d.ts.map