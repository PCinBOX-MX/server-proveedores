/**
 * Tipo de cambio USD→MXN: Venta BBVA + 0.20.
 * Fuente: iframe de información financiera BBVA.
 * Cache en memoria 1 h. Si falla, usa BBVA_USD_MXN_FALLBACK (o BANXICO_USD_MXN_FALLBACK).
 */
export declare function getUsdToMxnRate(): Promise<number>;
//# sourceMappingURL=exchange-rate.service.d.ts.map