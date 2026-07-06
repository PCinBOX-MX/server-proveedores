"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TECHSMART_XML_PLACEHOLDER_GSKU = void 0;
exports.isTechSmartPlaceholderGsku = isTechSmartPlaceholderGsku;
exports.normalizeTechSmartProductCodes = normalizeTechSmartProductCodes;
exports.repairTechSmartProductCodesIfNeeded = repairTechSmartProductCodesIfNeeded;
exports.resolveTechSmartExistenciaForProduct = resolveTechSmartExistenciaForProduct;
exports.buildTechSmartCatalogHint = buildTechSmartCatalogHint;
const techsmart_constants_1 = require("../../constants/techsmart.constants");
const prismaClient_1 = require("../../db/prismaClient");
const techsmart_client_1 = require("../../providers/techsmart/techsmart.client");
/** Valor constante del nodo GSKU en ExistenciasXML.xml (no identifica producto). */
exports.TECHSMART_XML_PLACEHOLDER_GSKU = "X8EyxF6SOXlBRWJ3h/IdVg==";
function isTechSmartPlaceholderGsku(value) {
    const trimmed = String(value || "").trim();
    if (!trimmed)
        return false;
    if (trimmed === exports.TECHSMART_XML_PLACEHOLDER_GSKU)
        return true;
    return (trimmed.length >= 16 &&
        /^[A-Za-z0-9+/]+=*$/.test(trimmed) &&
        (trimmed.includes("=") || trimmed.includes("+") || trimmed.includes("/")));
}
function normalizeTechSmartProductCodes(idProductExt, sku) {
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
    let codigoFabricante = null;
    if (skuVal && !skuIsPlaceholder && skuVal !== clave) {
        codigoFabricante = skuVal;
    }
    const needsSkuRepair = Boolean(clave) &&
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
function uniqueCodes(values) {
    const seen = new Set();
    const result = [];
    for (const raw of values) {
        const value = String(raw || "").trim();
        if (!value || seen.has(value))
            continue;
        seen.add(value);
        result.push(value);
    }
    return result;
}
async function lookupCodigoFabricanteForClave(clave) {
    const match = await prismaClient_1.prisma.products.findFirst({
        where: {
            providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
            idProductExt: clave,
            sku: { not: null },
            NOT: [{ sku: clave }, { sku: exports.TECHSMART_XML_PLACEHOLDER_GSKU }],
        },
        select: { sku: true },
    });
    if (match?.sku && !isTechSmartPlaceholderGsku(match.sku)) {
        return match.sku;
    }
    return null;
}
async function repairTechSmartProductCodesIfNeeded(product) {
    let normalized = normalizeTechSmartProductCodes(product.idProductExt, product.sku);
    if (normalized.needsDbRepair &&
        normalized.repaired &&
        normalized.clave &&
        !normalized.codigoFabricante &&
        product.idProduct != null) {
        const codigoFabricante = await lookupCodigoFabricanteForClave(normalized.clave);
        normalized = {
            ...normalized,
            codigoFabricante,
            repaired: {
                idProductExt: normalized.clave,
                sku: codigoFabricante,
            },
        };
    }
    if (normalized.needsDbRepair &&
        normalized.repaired &&
        product.idProduct != null) {
        await prismaClient_1.prisma.products.update({
            where: { idProduct: BigInt(product.idProduct) },
            data: {
                idProductExt: normalized.repaired.idProductExt,
                sku: normalized.repaired.sku,
            },
        });
    }
    return normalized;
}
function resolveOrderCodProducto(existencia, normalized, wsQueryCode) {
    const cveTmm = String(existencia.CveProductoTMM || "").trim();
    if (cveTmm && !isTechSmartPlaceholderGsku(cveTmm)) {
        return cveTmm;
    }
    if (normalized.clave) {
        return normalized.clave;
    }
    return wsQueryCode;
}
function buildExistenciaCandidates(normalized) {
    return uniqueCodes([normalized.clave]);
}
async function resolveTechSmartExistenciaForProduct(product, sessionId) {
    const normalized = await repairTechSmartProductCodesIfNeeded(product);
    const candidates = buildExistenciaCandidates(normalized);
    if (!candidates.length) {
        throw new techsmart_client_1.TechSmartWsError("El producto TechSmart no tiene clave (campo clave del FTP/XML) configurada", "CONFIG_ERROR");
    }
    let lastError;
    for (const code of candidates) {
        try {
            const existencia = await (0, techsmart_client_1.getExistenciaProducto)(code, sessionId);
            return {
                existencia,
                wsQueryCode: code,
                orderCodProducto: resolveOrderCodProducto(existencia, normalized, code),
            };
        }
        catch (error) {
            lastError = error;
        }
    }
    if (lastError instanceof techsmart_client_1.TechSmartWsError) {
        throw lastError;
    }
    throw new techsmart_client_1.TechSmartWsError("No se pudo consultar existencia TechSmart para este producto", "WS_BUSINESS_ERROR");
}
function buildTechSmartCatalogHint(product) {
    const normalized = normalizeTechSmartProductCodes(product.idProductExt, product.sku);
    const label = product.name?.trim() || normalized.clave || "producto";
    if (isTechSmartPlaceholderGsku(product.idProductExt)) {
        return (`Producto "${label}": idProductExt debe ser el campo clave del FTP ` +
            `(ej. TVPCEASUDR505O8G), no el nodo GSKU del XML. Sincroniza catálogo TechSmart.`);
    }
    if (isTechSmartPlaceholderGsku(product.sku)) {
        return (`Producto "${label}": sku debe ser codigo_fabricante del FTP ` +
            `(ej. DUAL-RTX5050-O8G), no el nodo GSKU. Sincroniza catálogo TechSmart.`);
    }
    return (`Producto "${label}": idProductExt debe ser la clave del FTP (campo clave, ej. TVPCEASUDR505O8G) ` +
        `y sku el codigo_fabricante (ej. DUAL-RTX5050-O8G). Sincroniza catálogo TechSmart.`);
}
//# sourceMappingURL=techsmart-product-code.service.js.map