import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";
import { prisma } from "../../db/prismaClient";
import { TechSmartExistenciaProducto } from "../../interfaces/providers/techsmart.interface";
import {
  getExistenciaProducto,
  TechSmartWsError,
} from "../../providers/techsmart/techsmart.client";

/** Valor constante del nodo GSKU en ExistenciasXML.xml (no identifica producto). */
export const TECHSMART_XML_PLACEHOLDER_GSKU = "X8EyxF6SOXlBRWJ3h/IdVg==";

export type TechSmartProductCodeSource = {
  idProduct?: number | bigint;
  idProductExt: string | null;
  sku?: string | null;
  name?: string | null;
};

export type TechSmartResolvedExistencia = {
  existencia: TechSmartExistenciaProducto;
  wsQueryCode: string;
  /** Código que debe ir en CodProducto del XML PedidoTMM. */
  orderCodProducto: string;
};

export type TechSmartNormalizedCodes = {
  /** Clave TechSmart del FTP/XML (campo clave). */
  clave: string | null;
  /** Código de fabricante del FTP/XML (campo codigo_fabricante). */
  codigoFabricante: string | null;
  needsDbRepair: boolean;
  repaired?: { idProductExt: string; sku: string | null };
};

export function isTechSmartPlaceholderGsku(value: string | null | undefined): boolean {
  const trimmed = String(value || "").trim();
  if (!trimmed) return false;
  if (trimmed === TECHSMART_XML_PLACEHOLDER_GSKU) return true;
  return (
    trimmed.length >= 16 &&
    /^[A-Za-z0-9+/]+=*$/.test(trimmed) &&
    (trimmed.includes("=") || trimmed.includes("+") || trimmed.includes("/"))
  );
}

export function normalizeTechSmartProductCodes(
  idProductExt: string | null | undefined,
  sku: string | null | undefined,
): TechSmartNormalizedCodes {
  const ext = String(idProductExt || "").trim();
  const skuVal = String(sku || "").trim();

  const extIsPlaceholder = isTechSmartPlaceholderGsku(ext);
  const skuIsPlaceholder = isTechSmartPlaceholderGsku(skuVal);

  // Reparación: idProductExt quedó con el GSKU del XML y sku con la clave real.
  if (extIsPlaceholder && skuVal && !skuIsPlaceholder) {
    return {
      clave: skuVal,
      codigoFabricante: null,
      needsDbRepair: true,
      repaired: { idProductExt: skuVal, sku: null },
    };
  }

  const clave = extIsPlaceholder ? null : ext || null;
  let codigoFabricante: string | null = null;

  if (skuVal && !skuIsPlaceholder && skuVal !== clave) {
    codigoFabricante = skuVal;
  }

  const needsSkuRepair =
    Boolean(clave) &&
    (!codigoFabricante || skuIsPlaceholder || skuVal === clave);

  return {
    clave,
    codigoFabricante,
    needsDbRepair: needsSkuRepair,
    ...(needsSkuRepair && clave
      ? { repaired: { idProductExt: clave, sku: codigoFabricante } }
      : {}),
  };
}

function uniqueCodes(values: Array<string | null | undefined>): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of values) {
    const value = String(raw || "").trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }

  return result;
}

async function lookupCodigoFabricanteForClave(
  clave: string,
): Promise<string | null> {
  const match = await prisma.products.findFirst({
    where: {
      providerId: TECHSMART_PROVIDER_ID,
      idProductExt: clave,
      sku: { not: null },
      NOT: [{ sku: clave }, { sku: TECHSMART_XML_PLACEHOLDER_GSKU }],
    },
    select: { sku: true },
  });

  if (match?.sku && !isTechSmartPlaceholderGsku(match.sku)) {
    return match.sku;
  }

  return null;
}

export async function repairTechSmartProductCodesIfNeeded(
  product: TechSmartProductCodeSource,
): Promise<TechSmartNormalizedCodes> {
  let normalized = normalizeTechSmartProductCodes(
    product.idProductExt,
    product.sku,
  );

  if (
    normalized.needsDbRepair &&
    normalized.repaired &&
    normalized.clave &&
    !normalized.codigoFabricante &&
    product.idProduct != null
  ) {
    const codigoFabricante = await lookupCodigoFabricanteForClave(
      normalized.clave,
    );
    normalized = {
      ...normalized,
      codigoFabricante,
      repaired: {
        idProductExt: normalized.clave,
        sku: codigoFabricante,
      },
    };
  }

  if (
    normalized.needsDbRepair &&
    normalized.repaired &&
    product.idProduct != null
  ) {
    await prisma.products.update({
      where: { idProduct: BigInt(product.idProduct) },
      data: {
        idProductExt: normalized.repaired.idProductExt,
        sku: normalized.repaired.sku,
      },
    });
  }

  return normalized;
}

function resolveOrderCodProducto(
  existencia: TechSmartExistenciaProducto,
  normalized: TechSmartNormalizedCodes,
  wsQueryCode: string,
): string {
  const cveTmm = String(existencia.CveProductoTMM || "").trim();
  if (cveTmm && !isTechSmartPlaceholderGsku(cveTmm)) {
    return cveTmm;
  }

  if (normalized.clave) {
    return normalized.clave;
  }

  return wsQueryCode;
}

function buildExistenciaCandidates(
  normalized: TechSmartNormalizedCodes,
): string[] {
  return uniqueCodes([normalized.clave]);
}

export async function resolveTechSmartExistenciaForProduct(
  product: TechSmartProductCodeSource,
  sessionId?: string,
): Promise<TechSmartResolvedExistencia> {
  const normalized = await repairTechSmartProductCodesIfNeeded(product);
  const candidates = buildExistenciaCandidates(normalized);

  if (!candidates.length) {
    throw new TechSmartWsError(
      "El producto TechSmart no tiene clave (campo clave del FTP/XML) configurada",
      "CONFIG_ERROR",
    );
  }

  let lastError: unknown;

  for (const code of candidates) {
    try {
      const existencia = await getExistenciaProducto(code, sessionId);

      return {
        existencia,
        wsQueryCode: code,
        orderCodProducto: resolveOrderCodProducto(
          existencia,
          normalized,
          code,
        ),
      };
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError instanceof TechSmartWsError) {
    throw lastError;
  }

  throw new TechSmartWsError(
    "No se pudo consultar existencia TechSmart para este producto",
    "WS_BUSINESS_ERROR",
  );
}

export function buildTechSmartCatalogHint(
  product: TechSmartProductCodeSource,
): string {
  const normalized = normalizeTechSmartProductCodes(
    product.idProductExt,
    product.sku,
  );
  const label = product.name?.trim() || normalized.clave || "producto";

  if (isTechSmartPlaceholderGsku(product.idProductExt)) {
    return (
      `Producto "${label}": idProductExt debe ser el campo clave del FTP ` +
      `(ej. TVPCEASUDR505O8G), no el nodo GSKU del XML. Sincroniza catálogo TechSmart.`
    );
  }

  if (isTechSmartPlaceholderGsku(product.sku)) {
    return (
      `Producto "${label}": sku debe ser codigo_fabricante del FTP ` +
      `(ej. DUAL-RTX5050-O8G), no el nodo GSKU. Sincroniza catálogo TechSmart.`
    );
  }

  return (
    `Producto "${label}": idProductExt debe ser la clave del FTP (campo clave, ej. TVPCEASUDR505O8G) ` +
    `y sku el codigo_fabricante (ej. DUAL-RTX5050-O8G). Sincroniza catálogo TechSmart.`
  );
}
