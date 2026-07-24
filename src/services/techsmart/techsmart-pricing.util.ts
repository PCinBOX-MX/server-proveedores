export const IVA_RATE = 0.16;
export const OPENPAY_PERCENT = 0.036;
export const OPENPAY_BASE = 3;

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isUsdMoneda(moneda?: string | null): boolean {
  const raw = String(moneda || "").toLowerCase();
  return raw.includes("dolar") || raw === "usd" || raw === "1";
}

/** Precio proveedor (FTP/WS) en pesos mexicanos. */
export function resolveOriginPriceMxn(params: {
  precio: number;
  moneda?: string | null;
  usdToMxn: number;
}): number {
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
export function calculateRetailPrice(
  originPriceMxn: number,
  profitMargin = 0,
): number {
  const precioProveedor = Number(originPriceMxn) * (1 + IVA_RATE);
  const precioConUtilidad = precioProveedor + Number(profitMargin);
  const comisionOpenPay = precioConUtilidad * OPENPAY_PERCENT;
  const precioFinal = precioConUtilidad + comisionOpenPay + OPENPAY_BASE;
  return roundMoney(precioFinal);
}

export function mapTechSmartPrice(
  precio: number,
  moneda: string | null | undefined,
  usdToMxn: number,
): number {
  return resolveOriginPriceMxn({ precio, moneda: moneda ?? null, usdToMxn });
}
