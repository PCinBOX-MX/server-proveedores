"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPENPAY_BASE = exports.OPENPAY_PERCENT = exports.IVA_RATE = void 0;
exports.roundMoney = roundMoney;
exports.isUsdMoneda = isUsdMoneda;
exports.resolveOriginPriceMxn = resolveOriginPriceMxn;
exports.calculateRetailPrice = calculateRetailPrice;
exports.mapTechSmartPrice = mapTechSmartPrice;
exports.IVA_RATE = 0.16;
exports.OPENPAY_PERCENT = 0.036;
exports.OPENPAY_BASE = 3;
function roundMoney(value) {
    return Math.round(value * 100) / 100;
}
function isUsdMoneda(moneda) {
    const raw = String(moneda || "").toLowerCase();
    return raw.includes("dolar") || raw === "usd" || raw === "1";
}
/** Precio proveedor (FTP/WS) en pesos mexicanos. */
function resolveOriginPriceMxn(params) {
    const precio = Number(params.precio);
    if (!Number.isFinite(precio)) {
        return 0;
    }
    if (isUsdMoneda(params.moneda)) {
        if (params.usdToMxn <= 0) {
            return precio;
        }
        return roundMoney(precio * params.usdToMxn);
    }
    return roundMoney(precio);
}
/** Precio de venta: origen MXN + margen + comisin OpenPay. (Sin agregar IVA extra al base para cuadrar con Excel) */
function calculateRetailPrice(originPriceMxn, profitMargin = 0) {
    const precioProveedor = Number(originPriceMxn) * (1 + exports.IVA_RATE);
    const precioConUtilidad = precioProveedor + Number(profitMargin);
    const comisionOpenPay = precioConUtilidad * exports.OPENPAY_PERCENT;
    const precioFinal = precioConUtilidad + comisionOpenPay + exports.OPENPAY_BASE;
    return roundMoney(precioFinal);
}
function mapTechSmartPrice(precio, moneda, usdToMxn) {
    return resolveOriginPriceMxn({ precio, moneda: moneda ?? null, usdToMxn });
}
//# sourceMappingURL=techsmart-pricing.util.js.map