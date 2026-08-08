export declare const IVA_RATE = 0.16;
export declare const OPENPAY_PERCENT = 0.036;
export declare const OPENPAY_BASE = 3;
export declare function roundMoney(value: number): number;
export declare function isUsdMoneda(moneda?: string | null): boolean;
/** Precio proveedor (FTP/WS) en pesos mexicanos. */
export declare function resolveOriginPriceMxn(params: {
    precio: number;
    moneda?: string | null;
    usdToMxn: number;
}): number;
/** Precio de venta: origen MXN + margen + comisin OpenPay. (Sin agregar IVA extra al base para cuadrar con Excel) */
export declare function calculateRetailPrice(originPriceMxn: number, profitMargin?: number): number;
export declare function mapTechSmartPrice(precio: number, moneda: string | null | undefined, usdToMxn: number): number;
//# sourceMappingURL=techsmart-pricing.util.d.ts.map