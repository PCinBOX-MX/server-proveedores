import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";
import {
  isTechSmartBranchDisabled,
  normalizeBranchName,
} from "../../constants/branches.constants";
import { logTechSmartService } from "../../utils/techsmart-logger.util";
import { prisma } from "../../db/prismaClient";
import { TechSmartWsError } from "../../providers/techsmart/techsmart.client";
import { humanizeTechSmartWsMessage } from "../../utils/techsmart-ws-message.util";
import { TechSmartExistenciaProducto } from "../../interfaces/providers/techsmart.interface";

export function formatTechSmartWsMessage(msg: unknown): string {
  return humanizeTechSmartWsMessage(msg);
}

export function mapBranchNameToCveSucursal(branchName?: string | null): string {
  const normalized = normalizeBranchName(branchName);

  if (normalized === "CDMX" || normalized.includes("CDMX")) {
    return "CDMX";
  }

  if (normalized === "GDL" || normalized.includes("GDL")) {
    return "GDL";
  }

  return process.env.TECHSMART_CVE_SUCURSAL_DEFAULT || "GDL";
}

export function readTechSmartWsStockBySucursal(
  existencia: TechSmartExistenciaProducto,
  cveSucursal?: string | null,
): number {
  const sucursal = normalizeBranchName(
    cveSucursal || process.env.TECHSMART_CVE_SUCURSAL_DEFAULT || "GDL",
  );
  const gdl = Number(existencia.GDL);
  const cdmx = Number(existencia.CDMX);
  const hasBranchStock = Number.isFinite(gdl) || Number.isFinite(cdmx);

  if (sucursal === "GDL" && Number.isFinite(gdl)) {
    return Math.max(0, gdl);
  }

  if (sucursal === "CDMX" && Number.isFinite(cdmx)) {
    return Math.max(0, cdmx);
  }

  if (hasBranchStock) {
    return sucursal === "CDMX"
      ? Number.isFinite(cdmx)
        ? Math.max(0, cdmx)
        : 0
      : Number.isFinite(gdl)
        ? Math.max(0, gdl)
        : 0;
  }

  const total = Number(existencia.Existencia);
  return Number.isFinite(total) ? Math.max(0, total) : 0;
}

export async function resolveTechSmartCveSucursalFromStoreId(
  storeId?: number | string | bigint | null,
): Promise<string> {
  if (storeId == null || storeId === "") {
    return process.env.TECHSMART_CVE_SUCURSAL_DEFAULT || "GDL";
  }

  const branch = await prisma.branches.findFirst({
    where: { idBranche: Number(storeId) },
    select: { name: true },
  });

  if (isTechSmartBranchDisabled(branch?.name)) {
    console.warn(
      `[techsmart] Sucursal ${branch?.name} deshabilitada; usando GDL para existencia/pedido.`,
    );
    return process.env.TECHSMART_CVE_SUCURSAL_DEFAULT || "GDL";
  }

  return mapBranchNameToCveSucursal(branch?.name);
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
  cveSucursal?: string | null,
): Promise<number | null> {
  logTechSmartService("resolveTechSmartDbStock", "in", {
    idProduct,
    storeId,
    cveSucursal,
  });

  const product = await prisma.products.findFirst({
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
  let branchId: number | null =
    storeId != null && storeId !== "" ? Number(storeId) : null;

  if (branchId == null && cveSucursal) {
    const branch = await prisma.branches.findFirst({
      where: {
        providerId: TECHSMART_PROVIDER_ID,
        name: mapBranchNameToCveSucursal(cveSucursal),
      },
      select: { idBranche: true },
    });
    branchId = branch ? Number(branch.idBranche) : null;
  }

  if (branchId != null && Number.isFinite(branchId)) {
    const branchStock = await prisma.product_stock.findFirst({
      where: {
        productId: Number(idProduct),
        branchId,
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
    cveSucursal,
    stock: result,
  });
  return result;
}

export function isTechSmartInsufficientStockMessage(message: string): boolean {
  return /no cuenta con suficiente existencia/i.test(message);
}

export function isTechSmartWsCatalogMissMessage(message: string): boolean {
  const text = String(message || "").toLowerCase();
  return (
    text.includes("no está en el catálogo techsmart") ||
    text.includes("no esta en el catalogo techsmart") ||
    text.includes("no está registrado en el catálogo") ||
    text.includes("no esta registrado en el catalogo") ||
    text.includes("no está en el catálogo ws techsmart") ||
    text.includes("webservice de pruebas")
  );
}

export function shouldUseStrictTechSmartWsStock(): boolean {
  if (process.env.TECHSMART_STRICT_WS_STOCK === "true") {
    return true;
  }
  if (process.env.TECHSMART_STRICT_WS_STOCK === "false") {
    return false;
  }
  return process.env.NODE_ENV !== "local";
}

export function isTechSmartLocalDbFallbackEnabled(): boolean {
  return shouldUseTechSmartDbStockFallback(
    new TechSmartWsError("local fallback probe", "WS_BUSINESS_ERROR"),
  );
}

export function isTechSmartLocalPedidoBypassEnabled(): boolean {
  if (process.env.NODE_ENV !== "local") {
    return false;
  }
  return process.env.TECHSMART_LOCAL_PEDIDO_BYPASS !== "false";
}

export function isTechSmartLocalPedidoBypassError(error: unknown): boolean {
  if (!(error instanceof TechSmartWsError)) {
    return false;
  }

  if (error.code !== "WS_BUSINESS_ERROR") {
    return false;
  }

  const message = error.message.toLowerCase();
  return (
    isTechSmartWsCatalogMissMessage(error.message) ||
    isTechSmartInsufficientStockMessage(error.message) ||
    message.includes("no cuenta con suficiente existencia")
  );
}
