/**
 * Tipo de cambio USD→MXN (FIX Banxico). Cache en memoria 1 h.
 * Si falla Banxico, usa BANXICO_USD_MXN_FALLBACK del .env.
 */
export declare function getUsdToMxnRate(): Promise<number>;
//# sourceMappingURL=exchange-rate.service.d.ts.map