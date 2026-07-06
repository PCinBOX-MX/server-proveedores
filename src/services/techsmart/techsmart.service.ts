import { prisma } from "../../db/prismaClient";
import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";
import { TechSmartPedidoTMMInput } from "../../interfaces/providers/techsmart-pedido.interface";
import {
  generarPedidoTMM,
  facturarPedido,
  relacionarPedidoGuia,
  getExistenciaProducto,
  getMisDomiciliosEntrega,
  isTechSmartWsConfigured,
  loginTechSmart,
  TechSmartWsError,
} from "../../providers/techsmart/techsmart.client";
import {
  resolveTechSmartDbStock,
  readTechSmartWsStockBySucursal,
  resolveTechSmartCveSucursalFromStoreId,
  shouldUseTechSmartDbStockFallback,
  isTechSmartWsCatalogMissMessage,
  isTechSmartLocalDbFallbackEnabled,
  isTechSmartLocalPedidoBypassEnabled,
  isTechSmartLocalPedidoBypassError,
} from "./techsmart-stock.util";
import { buildPedidoTMMXml } from "./pedido-xml.builder";
import { applyTechSmartWsPricingToPedido } from "./pedido-ws-pricing.service";
import { getUsdToMxnRate } from "../exchange-rate.service";
import {
  calculateRetailPrice,
  mapTechSmartPrice as mapSupplierPriceToMxn,
} from "./techsmart-pricing.util";
import { TechSmartExistenciaProducto } from "../../interfaces/providers/techsmart.interface";
import { logTechSmartService } from "../../utils/techsmart-logger.util";
import {
  buildTechSmartCatalogHint,
  resolveTechSmartExistenciaForProduct,
} from "./techsmart-product-code.service";
export { TechSmartWsError };

export class TechSmartValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TechSmartValidationError";
  }
}

type TechSmartProductRecord = {
  idProduct: bigint | number;
  idProductExt: string | null;
  sku?: string | null;
  name: string;
  providerId: bigint | number;
};

export async function validateTechSmartProducts(
  idProducts: number[],
): Promise<TechSmartProductRecord[]> {
  if (!Array.isArray(idProducts) || idProducts.length === 0) {
    throw new TechSmartValidationError(
      "Debes enviar al menos un idProduct de TechSmart",
    );
  }

  const products = await prisma.products.findMany({
    where: {
      idProduct: { in: idProducts.map(Number) },
      providerId: TECHSMART_PROVIDER_ID,
      active: 1,
    },
    select: {
      idProduct: true,
      idProductExt: true,
      sku: true,
      name: true,
      providerId: true,
    },
  });

  const foundIds = new Set(
    products.map((p: TechSmartProductRecord) => Number(p.idProduct)),
  );
  const missingIds = idProducts.filter((id) => !foundIds.has(Number(id)));

  if (missingIds.length > 0) {
    throw new TechSmartValidationError(
      `Los siguientes productos no pertenecen a TechSmart (providerId 2) o no existen: ${missingIds.join(", ")}`,
    );
  }

  const withoutExt = products.filter((p: TechSmartProductRecord) => !p.idProductExt);
  if (withoutExt.length > 0) {
    throw new TechSmartValidationError(
      `Los productos ${withoutExt.map((p: TechSmartProductRecord) => Number(p.idProduct)).join(", ")} no tienen idProductExt`,
    );
  }

  return products;
}

export async function crearPedido(params: {
  xmlPedido?: string;
  pedido?: TechSmartPedidoTMMInput;
  idProducts?: number[];
  sessionId?: string;
}) {
  if (params.idProducts?.length) {
    const products = await validateTechSmartProducts(params.idProducts);
    const allowedCodes = new Set<string>();
    for (const product of products) {
      if (product.idProductExt) {
        allowedCodes.add(String(product.idProductExt));
      }
      if (product.sku) {
        allowedCodes.add(String(product.sku));
      }
    }

    const pedidoProductos =
      params.pedido?.Productos ||
      extractProductosFromXml(params.xmlPedido || "");

    for (const item of pedidoProductos) {
      if (!allowedCodes.has(String(item.CodProducto))) {
        throw new TechSmartValidationError(
          `El CodProducto "${item.CodProducto}" no pertenece a los idProducts TechSmart enviados`,
        );
      }
    }
  }

  const xmlPedido = params.pedido
    ? buildPedidoFromInput(params.pedido)
    : ensureCveClienteInPedidoXml(String(params.xmlPedido || ""));

  let pedidoForWs = params.pedido;
  if (pedidoForWs) {
    pedidoForWs = await applyTechSmartWsPricingToPedido(
      pedidoForWs,
      params.sessionId,
      isTechSmartLocalDbFallbackEnabled(),
    );
  }

  const xmlForWs = pedidoForWs
    ? buildPedidoFromInput(pedidoForWs)
    : xmlPedido;

  logTechSmartService("crearPedido", "in", {
    idProducts: params.idProducts,
    xmlLength: xmlForWs.length,
    moneda: pedidoForWs?.Moneda,
  });

  let folioPedido: string;
  try {
    folioPedido = await generarPedidoTMM(xmlForWs, params.sessionId);
  } catch (error) {
    if (
      isTechSmartLocalPedidoBypassEnabled() &&
      isTechSmartLocalPedidoBypassError(error)
    ) {
      folioPedido = `LOCAL-DEV-${Date.now()}`;
      console.warn(
        `[techsmart] Pedido simulado en local (producto no disponible en WS DEV): ${folioPedido}`,
        error instanceof Error ? error.message : error,
      );
      logTechSmartService("crearPedido", "out", {
        folioPedido,
        localDevBypass: true,
      });
      return { folioPedido, xmlPedido: xmlForWs, localDevBypass: true as const };
    }
    throw error;
  }

  logTechSmartService("crearPedido", "out", { folioPedido });

  return { folioPedido, xmlPedido: xmlForWs };
}

function resolveTechSmartCveCliente(): string {
  const cveCliente = (process.env.CLIENT_WS_TECHSMART || "").trim();
  if (!cveCliente) {
    throw new TechSmartValidationError(
      "Falta CLIENT_WS_TECHSMART (CveCliente) en server-proveedores",
    );
  }
  return cveCliente;
}

function ensureCveClienteInPedidoXml(xmlPedido: string): string {
  if (!xmlPedido.trim()) {
    throw new TechSmartValidationError(
      "Debes enviar xmlPedido o el objeto pedido en el body",
    );
  }

  if (/CveCliente="[^"]+"/.test(xmlPedido)) {
    return xmlPedido;
  }

  const cveCliente = resolveTechSmartCveCliente();
  const withCveCliente = xmlPedido.replace(
    /(<pedido:Emisor\b)([^>]*)(\/>)/,
    `$1$2 CveCliente="${cveCliente}"$3`,
  );

  if (withCveCliente === xmlPedido) {
    throw new TechSmartValidationError(
      "El XML del pedido no incluye CveCliente y no se pudo normalizar",
    );
  }

  return withCveCliente;
}

function buildPedidoFromInput(pedido?: TechSmartPedidoTMMInput): string {
  if (!pedido) {
    throw new TechSmartValidationError(
      "Debes enviar xmlPedido o el objeto pedido en el body",
    );
  }

  if (!pedido.Productos?.length) {
    throw new TechSmartValidationError(
      "El pedido debe incluir al menos un producto TechSmart",
    );
  }

  const defaultCliente = resolveTechSmartCveCliente();
  const pedidoNormalizado: TechSmartPedidoTMMInput = {
    ...pedido,
    Emisor: {
      ...pedido.Emisor,
      CveCliente: pedido.Emisor.CveCliente?.trim() || defaultCliente,
    },
  };

  if (!pedidoNormalizado.Emisor.CveCliente) {
    throw new TechSmartValidationError(
      "Falta CveCliente en el pedido TechSmart (Emisor)",
    );
  }

  return buildPedidoTMMXml(pedidoNormalizado);
}

function extractProductosFromXml(xmlPedido: string) {
  const matches = [...xmlPedido.matchAll(/CodProducto="([^"]+)"/g)];
  return matches.map((match) => ({ CodProducto: match[1] || "" }));
}

export async function vincularGuiaPedido(params: {
  folioPedido: string;
  guiaPedido: string;
  archivoPdfGuiaBase64: string;
  nombrePaqueteria: string;
  sessionId?: string;
}) {
  logTechSmartService("vincularGuiaPedido", "in", {
    folioPedido: params.folioPedido,
    guiaPedido: params.guiaPedido,
    nombrePaqueteria: params.nombrePaqueteria,
    pdfLength: params.archivoPdfGuiaBase64.length,
  });
  const result = await relacionarPedidoGuia(
    {
      folioPedido: params.folioPedido,
      guiaPedido: params.guiaPedido,
      archivoPdfGuiaBase64: params.archivoPdfGuiaBase64,
      nombrePaqueteria: params.nombrePaqueteria,
    },
    params.sessionId,
  );
  logTechSmartService("vincularGuiaPedido", "out", { result });

  return { result };
}

export async function consultarFacturaPedido(
  folioPedido: string,
  sessionId?: string,
) {
  logTechSmartService("consultarFacturaPedido", "in", { folioPedido });
  const factura = await facturarPedido(folioPedido, sessionId);
  logTechSmartService("consultarFacturaPedido", "out", { factura });
  return { factura };
}

export async function testLogin() {
  logTechSmartService("testLogin", "in", {});
  const sessionId = await loginTechSmart();
  const result = { sessionId, wsUrl: process.env.WS_TECHSMART_URL };
  logTechSmartService("testLogin", "out", {
    sessionId: `${String(sessionId).slice(0, 8)}...`,
    wsUrl: result.wsUrl,
  });
  return result;
}

export async function obtenerDomiciliosEntrega(sessionId?: string) {
  logTechSmartService("obtenerDomiciliosEntrega", "in", { sessionId });
  const domicilios = await getMisDomiciliosEntrega(sessionId);
  logTechSmartService("obtenerDomiciliosEntrega", "out", domicilios);
  return domicilios;
}

export { getUsdToMxnRate };

export function mapTechSmartPrice(
  existencia: TechSmartExistenciaProducto,
  usdToMxn: number,
): number {
  return mapSupplierPriceToMxn(
    Number(existencia.Precio),
    existencia.Moneda,
    usdToMxn,
  );
}

async function getTechSmartProfitMargin(
  idProductExt: string | null,
): Promise<number> {
  if (!idProductExt) {
    return 0;
  }

  const providerRow = await prisma.products_providers.findFirst({
    where: {
      idProductExt,
      providerId: TECHSMART_PROVIDER_ID,
    },
    select: { profitMargin: true },
  });

  return Number(providerRow?.profitMargin ?? 0);
}

async function resolveTechSmartRetailPricing(params: {
  existencia: TechSmartExistenciaProducto;
  idProductExt: string | null;
  usdToMxn: number;
  profitMargin?: number | null;
}) {
  const originPriceMxn = mapTechSmartPrice(params.existencia, params.usdToMxn);
  const profitMargin =
    params.profitMargin != null
      ? Number(params.profitMargin)
      : await getTechSmartProfitMargin(params.idProductExt);

  return {
    originPriceMxn,
    price: calculateRetailPrice(originPriceMxn, profitMargin),
    tipoCambio: params.usdToMxn > 0 ? params.usdToMxn : null,
  };
}

async function resolveTechSmartProduct(params: {
  idProduct?: number;
  idProductExt?: string;
}): Promise<TechSmartProductRecord> {
  if (params.idProduct) {
    const product = await prisma.products.findFirst({
      where: {
        idProduct: Number(params.idProduct),
        providerId: TECHSMART_PROVIDER_ID,
        active: 1,
      },
      select: {
        idProduct: true,
        idProductExt: true,
        sku: true,
        name: true,
        providerId: true,
      },
    });

    if (!product?.idProductExt) {
      throw new TechSmartValidationError("Producto TechSmart no encontrado");
    }

    return product;
  }

  if (params.idProductExt) {
    const product = await prisma.products.findFirst({
      where: {
        idProductExt: String(params.idProductExt),
        providerId: TECHSMART_PROVIDER_ID,
        active: 1,
      },
      select: {
        idProduct: true,
        idProductExt: true,
        sku: true,
        name: true,
        providerId: true,
      },
    });

    if (!product) {
      throw new TechSmartValidationError("Producto TechSmart no encontrado");
    }

    return product;
  }

  throw new TechSmartValidationError("Debes enviar idProduct o idProductExt");
}

export async function consultarExistenciaProducto(params: {
  idProduct?: number;
  idProductExt?: string;
  sessionId?: string;
  storeId?: number | string | bigint | null;
  cveSucursal?: string | null;
  allowDbFallback?: boolean;
  profitMargin?: number | null;
}) {
  logTechSmartService("consultarExistenciaProducto", "in", params);
  const product = await resolveTechSmartProduct(params);
  const idProduct = Number(product.idProduct);
  const allowDbFallback = params.allowDbFallback !== false;
  const cveSucursal =
    params.cveSucursal ??
    (await resolveTechSmartCveSucursalFromStoreId(params.storeId));

  if (!isTechSmartWsConfigured()) {
    const dbStock = await resolveTechSmartDbStock(
      idProduct,
      params.storeId,
      cveSucursal,
    );
    if (dbStock != null) {
      console.warn(
        `[techsmart] WS no configurado; usando stock BD (${dbStock}) para ${product.idProductExt}.`,
      );
      return {
        idProduct,
        idProductExt: String(product.idProductExt),
        name: product.name,
        existencia: null,
        price: null,
        stock: dbStock,
        source: "db_fallback" as const,
      };
    }

    throw new TechSmartWsError(
      "[techsmart] WS no configurado y sin stock en BD para este producto",
      "CONFIG_ERROR",
    );
  }

  try {
    const resolved = await resolveTechSmartExistenciaForProduct(
      {
        idProduct: product.idProduct,
        idProductExt: product.idProductExt,
        sku: product.sku ?? null,
        name: product.name,
      },
      params.sessionId,
    );
    const usdToMxn = await getUsdToMxnRate();
    const pricing = await resolveTechSmartRetailPricing({
      existencia: resolved.existencia,
      idProductExt: product.idProductExt,
      usdToMxn,
      ...(params.profitMargin !== undefined
        ? { profitMargin: params.profitMargin }
        : {}),
    });

    const result = {
      idProduct,
      idProductExt: resolved.orderCodProducto,
      name: product.name,
      existencia: resolved.existencia,
      originPriceMxn: pricing.originPriceMxn,
      price: pricing.price,
      tipoCambio: pricing.tipoCambio,
      stock: readTechSmartWsStockBySucursal(resolved.existencia, cveSucursal),
      source: "techsmart_ws" as const,
      wsQueryCode: resolved.wsQueryCode,
      cveSucursal,
    };
    logTechSmartService("consultarExistenciaProducto", "out", result);
    return result;
  } catch (error) {
    const canUseDbFallback =
      allowDbFallback && shouldUseTechSmartDbStockFallback(error);

    if (!canUseDbFallback) {
      if (
        error instanceof TechSmartWsError &&
        error.code === "WS_BUSINESS_ERROR" &&
        !isTechSmartWsCatalogMissMessage(error.message)
      ) {
        throw new TechSmartWsError(
          `${error.message} ${buildTechSmartCatalogHint({
            idProduct: product.idProduct,
            idProductExt: product.idProductExt,
            sku: product.sku ?? null,
            name: product.name,
          })}`,
          error.code,
        );
      }

      logTechSmartService("consultarExistenciaProducto", "error", error);
      throw error;
    }

    const dbStock = await resolveTechSmartDbStock(
      idProduct,
      params.storeId,
      cveSucursal,
    );

    if (dbStock == null) {
      logTechSmartService("consultarExistenciaProducto", "error", error);
      throw error;
    }

    console.warn(
      `[techsmart] WS falló para ${product.idProductExt}, usando stock BD (${dbStock}).`,
      error instanceof Error ? error.message : error,
    );

    const fallback = {
      idProduct,
      idProductExt: String(product.idProductExt),
      name: product.name,
      existencia: null,
      price: null,
      stock: dbStock,
      source: "db_fallback" as const,
      wsError:
        error instanceof TechSmartWsError
          ? error.message
          : "Error al consultar existencia TechSmart",
    };
    logTechSmartService("consultarExistenciaProducto", "out", fallback);
    return fallback;
  }
}

export async function consultarExistenciaMultiple(
  idProducts: number[],
  sessionId?: string,
) {
  logTechSmartService("consultarExistenciaMultiple", "in", { idProducts });
  const products = await validateTechSmartProducts(idProducts);
  const usdToMxn = await getUsdToMxnRate();

  const results = await Promise.all(
    products.map(async (product) => {
      try {
        const existencia = await getExistenciaProducto(
          String(product.idProductExt),
          sessionId,
        );

        const pricing = await resolveTechSmartRetailPricing({
          existencia,
          idProductExt: product.idProductExt,
          usdToMxn,
        });

        return {
          idProduct: Number(product.idProduct),
          idProductExt: String(product.idProductExt),
          name: product.name,
          existencia,
          originPriceMxn: pricing.originPriceMxn,
          price: pricing.price,
          tipoCambio: pricing.tipoCambio,
          stock: Number(existencia.Existencia),
          error: null as string | null,
        };
      } catch (error) {
        return {
          idProduct: Number(product.idProduct),
          idProductExt: product.idProductExt,
          name: product.name,
          existencia: null,
          price: null,
          stock: null,
          error:
            error instanceof TechSmartWsError
              ? error.message
              : "Error al consultar existencia",
        };
      }
    }),
  );
  logTechSmartService("consultarExistenciaMultiple", "out", results);
  return results;
}

export async function enrichProductWithTechSmartWs(product: {
  idProductExt: string | null;
  providerId: number | bigint;
  profitMargin?: number | null;
}) {
  if (
    Number(product.providerId) !== TECHSMART_PROVIDER_ID ||
    !product.idProductExt
  ) {
    return {
      existencia: null,
      price: null,
      stock: null,
      error: null as string | null,
    };
  }

  try {
    const consultParams: {
      idProductExt: string;
      profitMargin?: number | null;
    } = {
      idProductExt: String(product.idProductExt),
    };
    if (product.profitMargin !== undefined) {
      consultParams.profitMargin = product.profitMargin;
    }

    const data = await consultarExistenciaProducto(consultParams);

    const result = {
      existencia: data.existencia,
      price: data.price,
      stock: data.stock,
      error: null,
    };
    logTechSmartService("enrichProductWithTechSmartWs", "out", result);
    return result;
  } catch (error) {
    const result = {
      existencia: null,
      price: null,
      stock: null,
      error:
        error instanceof TechSmartWsError
          ? error.message
          : "Error al consultar existencia TechSmart",
    };
    logTechSmartService("enrichProductWithTechSmartWs", "error", result);
    return result;
  }
}
