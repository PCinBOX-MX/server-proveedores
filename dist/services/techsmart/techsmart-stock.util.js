"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatTechSmartWsMessage = formatTechSmartWsMessage;
exports.mapBranchNameToCveSucursal = mapBranchNameToCveSucursal;
exports.readTechSmartWsStockBySucursal = readTechSmartWsStockBySucursal;
exports.resolveTechSmartCveSucursalFromStoreId = resolveTechSmartCveSucursalFromStoreId;
exports.shouldUseTechSmartDbStockFallback = shouldUseTechSmartDbStockFallback;
exports.resolveTechSmartDbStock = resolveTechSmartDbStock;
exports.isTechSmartInsufficientStockMessage = isTechSmartInsufficientStockMessage;
exports.isTechSmartWsCatalogMissMessage = isTechSmartWsCatalogMissMessage;
exports.shouldUseStrictTechSmartWsStock = shouldUseStrictTechSmartWsStock;
exports.isTechSmartLocalDbFallbackEnabled = isTechSmartLocalDbFallbackEnabled;
exports.isTechSmartLocalPedidoBypassEnabled = isTechSmartLocalPedidoBypassEnabled;
exports.isTechSmartLocalPedidoBypassError = isTechSmartLocalPedidoBypassError;
const techsmart_constants_1 = require("../../constants/techsmart.constants");
const branches_constants_1 = require("../../constants/branches.constants");
const techsmart_logger_util_1 = require("../../utils/techsmart-logger.util");
const prismaClient_1 = require("../../db/prismaClient");
const techsmart_client_1 = require("../../providers/techsmart/techsmart.client");
const techsmart_ws_message_util_1 = require("../../utils/techsmart-ws-message.util");
function formatTechSmartWsMessage(msg) {
    return (0, techsmart_ws_message_util_1.humanizeTechSmartWsMessage)(msg);
}
function mapBranchNameToCveSucursal(branchName) {
    const normalized = (0, branches_constants_1.normalizeBranchName)(branchName);
    if (normalized === "CDMX" || normalized.includes("CDMX")) {
        return "CDMX";
    }
    if (normalized === "GDL" || normalized.includes("GDL")) {
        return "GDL";
    }
    return process.env.TECHSMART_CVE_SUCURSAL_DEFAULT || "GDL";
}
function readTechSmartWsStockBySucursal(existencia, cveSucursal) {
    const sucursal = (0, branches_constants_1.normalizeBranchName)(cveSucursal || process.env.TECHSMART_CVE_SUCURSAL_DEFAULT || "GDL");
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
async function resolveTechSmartCveSucursalFromStoreId(storeId) {
    if (storeId == null || storeId === "") {
        return process.env.TECHSMART_CVE_SUCURSAL_DEFAULT || "GDL";
    }
    const branch = await prismaClient_1.prisma.branches.findFirst({
        where: { idBranche: Number(storeId) },
        select: { name: true },
    });
    if ((0, branches_constants_1.isTechSmartBranchDisabled)(branch?.name)) {
        console.warn(`[techsmart] Sucursal ${branch?.name} deshabilitada; usando GDL para existencia/pedido.`);
        return process.env.TECHSMART_CVE_SUCURSAL_DEFAULT || "GDL";
    }
    return mapBranchNameToCveSucursal(branch?.name);
}
function shouldUseTechSmartDbStockFallback(error) {
    if (process.env.TECHSMART_STOCK_FALLBACK_DB === "false") {
        return false;
    }
    if (process.env.TECHSMART_STOCK_FALLBACK_DB === "true") {
        return true;
    }
    if (process.env.NODE_ENV !== "local") {
        return false;
    }
    return (error instanceof techsmart_client_1.TechSmartWsError &&
        [
            "WS_BUSINESS_ERROR",
            "CONNECTION_ERROR",
            "HTTP_ERROR",
            "INVALID_RESPONSE",
            "CONFIG_ERROR",
        ].includes(error.code));
}
async function resolveTechSmartDbStock(idProduct, storeId, cveSucursal) {
    (0, techsmart_logger_util_1.logTechSmartService)("resolveTechSmartDbStock", "in", {
        idProduct,
        storeId,
        cveSucursal,
    });
    const product = await prismaClient_1.prisma.products.findFirst({
        where: {
            idProduct: Number(idProduct),
            providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
            active: 1,
        },
        select: { stock: true },
    });
    if (!product) {
        return null;
    }
    let available = Number(product.stock ?? 0);
    let branchId = storeId != null && storeId !== "" ? Number(storeId) : null;
    if (branchId == null && cveSucursal) {
        const branch = await prismaClient_1.prisma.branches.findFirst({
            where: {
                providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
                name: mapBranchNameToCveSucursal(cveSucursal),
            },
            select: { idBranche: true },
        });
        branchId = branch ? Number(branch.idBranche) : null;
    }
    if (branchId != null && Number.isFinite(branchId)) {
        const branchStock = await prismaClient_1.prisma.product_stock.findFirst({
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
    (0, techsmart_logger_util_1.logTechSmartService)("resolveTechSmartDbStock", "out", {
        idProduct,
        storeId,
        cveSucursal,
        stock: result,
    });
    return result;
}
function isTechSmartInsufficientStockMessage(message) {
    return /no cuenta con suficiente existencia/i.test(message);
}
function isTechSmartWsCatalogMissMessage(message) {
    const text = String(message || "").toLowerCase();
    return (text.includes("no está en el catálogo techsmart") ||
        text.includes("no esta en el catalogo techsmart") ||
        text.includes("no está registrado en el catálogo") ||
        text.includes("no esta registrado en el catalogo") ||
        text.includes("no está en el catálogo ws techsmart") ||
        text.includes("webservice de pruebas"));
}
function shouldUseStrictTechSmartWsStock() {
    if (process.env.TECHSMART_STRICT_WS_STOCK === "true") {
        return true;
    }
    if (process.env.TECHSMART_STRICT_WS_STOCK === "false") {
        return false;
    }
    return process.env.NODE_ENV !== "local";
}
function isTechSmartLocalDbFallbackEnabled() {
    return shouldUseTechSmartDbStockFallback(new techsmart_client_1.TechSmartWsError("local fallback probe", "WS_BUSINESS_ERROR"));
}
function isTechSmartLocalPedidoBypassEnabled() {
    if (process.env.NODE_ENV !== "local") {
        return false;
    }
    return process.env.TECHSMART_LOCAL_PEDIDO_BYPASS !== "false";
}
function isTechSmartLocalPedidoBypassError(error) {
    if (!(error instanceof techsmart_client_1.TechSmartWsError)) {
        return false;
    }
    if (error.code !== "WS_BUSINESS_ERROR") {
        return false;
    }
    const message = error.message.toLowerCase();
    return (isTechSmartWsCatalogMissMessage(error.message) ||
        isTechSmartInsufficientStockMessage(error.message) ||
        message.includes("no cuenta con suficiente existencia"));
}
//# sourceMappingURL=techsmart-stock.util.js.map