import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";
import { logTechSmartService } from "../../utils/techsmart-logger.util";
import { prismaPrincipal } from "../../db/prismaPrincipal";
import { TechSmartWsError } from "../../providers/techsmart/techsmart.client";

export function formatTechSmartWsMessage(msg: unknown): string {
  if (typeof msg === "string" && msg.trim()) {
    return msg.trim();
  }

  if (msg == null) {
    return "Error en la respuesta del webservice TechSmart";
  }

  if (typeof msg === "object") {
    try {
      return JSON.stringify(msg);
    } catch {
      return "Error en la respuesta del webservice TechSmart";
    }
  }

  return String(msg);
}

export function shouldUseTechSmartDbStockFallback(error: unknown): boolean {
  if (process.env.TECHSMART_STOCK_FALLBACK_DB === "false") {
    return false;
  }

  if (process.env.TECHSMART_STOCK_FALLBACK_DB === "true") {
    return true;
  }

  if (process.env.NODE_ENV !== "local") {
    return false;
  }

  return (
    error instanceof TechSmartWsError &&
    [
      "WS_BUSINESS_ERROR",
      "CONNECTION_ERROR",
      "HTTP_ERROR",
      "INVALID_RESPONSE",
      "CONFIG_ERROR",
    ].includes(error.code)
  );
}

export async function resolveTechSmartDbStock(
  idProduct: number,
  storeId?: number | string | bigint | null,
): Promise<number | null> {
  logTechSmartService("resolveTechSmartDbStock", "in", { idProduct, storeId });

  const product = await prismaPrincipal.products.findFirst({
    where: {
      idProduct: Number(idProduct),
      providerId: TECHSMART_PROVIDER_ID,
      active: 1,
    },
    select: { stock: true },
  });

  if (!product) {
    return null;
  }

  let available = Number(product.stock ?? 0);

  if (storeId != null && storeId !== "") {
    const branchStock = await prismaPrincipal.product_stock.findFirst({
      where: {
        productId: Number(idProduct),
        branchId: Number(storeId),
      },
      select: { stock: true },
    });

    if (branchStock?.stock != null) {
      available = Number(branchStock.stock);
    }
  }

  const result = Number.isFinite(available) ? available : null;
  logTechSmartService("resolveTechSmartDbStock", "out", {
    idProduct,
    storeId,
    stock: result,
  });
  return result;
}
