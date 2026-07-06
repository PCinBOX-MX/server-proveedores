"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUsdToMxnRate = exports.TechSmartValidationError = exports.TechSmartWsError = void 0;
exports.validateTechSmartProducts = validateTechSmartProducts;
exports.crearPedido = crearPedido;
exports.vincularGuiaPedido = vincularGuiaPedido;
exports.consultarFacturaPedido = consultarFacturaPedido;
exports.testLogin = testLogin;
exports.obtenerDomiciliosEntrega = obtenerDomiciliosEntrega;
exports.mapTechSmartPrice = mapTechSmartPrice;
exports.consultarExistenciaProducto = consultarExistenciaProducto;
exports.consultarExistenciaMultiple = consultarExistenciaMultiple;
exports.enrichProductWithTechSmartWs = enrichProductWithTechSmartWs;
const prismaClient_1 = require("../../db/prismaClient");
const techsmart_constants_1 = require("../../constants/techsmart.constants");
const techsmart_client_1 = require("../../providers/techsmart/techsmart.client");
Object.defineProperty(exports, "TechSmartWsError", { enumerable: true, get: function () { return techsmart_client_1.TechSmartWsError; } });
const techsmart_stock_util_1 = require("./techsmart-stock.util");
const pedido_xml_builder_1 = require("./pedido-xml.builder");
const pedido_ws_pricing_service_1 = require("./pedido-ws-pricing.service");
const exchange_rate_service_1 = require("../exchange-rate.service");
Object.defineProperty(exports, "getUsdToMxnRate", { enumerable: true, get: function () { return exchange_rate_service_1.getUsdToMxnRate; } });
const techsmart_pricing_util_1 = require("./techsmart-pricing.util");
const techsmart_logger_util_1 = require("../../utils/techsmart-logger.util");
const techsmart_product_code_service_1 = require("./techsmart-product-code.service");
class TechSmartValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = "TechSmartValidationError";
    }
}
exports.TechSmartValidationError = TechSmartValidationError;
async function validateTechSmartProducts(idProducts) {
    if (!Array.isArray(idProducts) || idProducts.length === 0) {
        throw new TechSmartValidationError("Debes enviar al menos un idProduct de TechSmart");
    }
    const products = await prismaClient_1.prisma.products.findMany({
        where: {
            idProduct: { in: idProducts.map(Number) },
            providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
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
    const foundIds = new Set(products.map((p) => Number(p.idProduct)));
    const missingIds = idProducts.filter((id) => !foundIds.has(Number(id)));
    if (missingIds.length > 0) {
        throw new TechSmartValidationError(`Los siguientes productos no pertenecen a TechSmart (providerId 2) o no existen: ${missingIds.join(", ")}`);
    }
    const withoutExt = products.filter((p) => !p.idProductExt);
    if (withoutExt.length > 0) {
        throw new TechSmartValidationError(`Los productos ${withoutExt.map((p) => Number(p.idProduct)).join(", ")} no tienen idProductExt`);
    }
    return products;
}
async function crearPedido(params) {
    if (params.idProducts?.length) {
        const products = await validateTechSmartProducts(params.idProducts);
        const allowedCodes = new Set();
        for (const product of products) {
            if (product.idProductExt) {
                allowedCodes.add(String(product.idProductExt));
            }
            if (product.sku) {
                allowedCodes.add(String(product.sku));
            }
        }
        const pedidoProductos = params.pedido?.Productos ||
            extractProductosFromXml(params.xmlPedido || "");
        for (const item of pedidoProductos) {
            if (!allowedCodes.has(String(item.CodProducto))) {
                throw new TechSmartValidationError(`El CodProducto "${item.CodProducto}" no pertenece a los idProducts TechSmart enviados`);
            }
        }
    }
    const xmlPedido = params.pedido
        ? buildPedidoFromInput(params.pedido)
        : ensureCveClienteInPedidoXml(String(params.xmlPedido || ""));
    let pedidoForWs = params.pedido;
    if (pedidoForWs) {
        pedidoForWs = await (0, pedido_ws_pricing_service_1.applyTechSmartWsPricingToPedido)(pedidoForWs, params.sessionId, (0, techsmart_stock_util_1.isTechSmartLocalDbFallbackEnabled)());
    }
    const xmlForWs = pedidoForWs
        ? buildPedidoFromInput(pedidoForWs)
        : xmlPedido;
    (0, techsmart_logger_util_1.logTechSmartService)("crearPedido", "in", {
        idProducts: params.idProducts,
        xmlLength: xmlForWs.length,
        moneda: pedidoForWs?.Moneda,
    });
    let folioPedido;
    try {
        folioPedido = await (0, techsmart_client_1.generarPedidoTMM)(xmlForWs, params.sessionId);
    }
    catch (error) {
        if ((0, techsmart_stock_util_1.isTechSmartLocalPedidoBypassEnabled)() &&
            (0, techsmart_stock_util_1.isTechSmartLocalPedidoBypassError)(error)) {
            folioPedido = `LOCAL-DEV-${Date.now()}`;
            console.warn(`[techsmart] Pedido simulado en local (producto no disponible en WS DEV): ${folioPedido}`, error instanceof Error ? error.message : error);
            (0, techsmart_logger_util_1.logTechSmartService)("crearPedido", "out", {
                folioPedido,
                localDevBypass: true,
            });
            return { folioPedido, xmlPedido: xmlForWs, localDevBypass: true };
        }
        throw error;
    }
    (0, techsmart_logger_util_1.logTechSmartService)("crearPedido", "out", { folioPedido });
    return { folioPedido, xmlPedido: xmlForWs };
}
function resolveTechSmartCveCliente() {
    const cveCliente = (process.env.CLIENT_WS_TECHSMART || "").trim();
    if (!cveCliente) {
        throw new TechSmartValidationError("Falta CLIENT_WS_TECHSMART (CveCliente) en server-proveedores");
    }
    return cveCliente;
}
function ensureCveClienteInPedidoXml(xmlPedido) {
    if (!xmlPedido.trim()) {
        throw new TechSmartValidationError("Debes enviar xmlPedido o el objeto pedido en el body");
    }
    if (/CveCliente="[^"]+"/.test(xmlPedido)) {
        return xmlPedido;
    }
    const cveCliente = resolveTechSmartCveCliente();
    const withCveCliente = xmlPedido.replace(/(<pedido:Emisor\b)([^>]*)(\/>)/, `$1$2 CveCliente="${cveCliente}"$3`);
    if (withCveCliente === xmlPedido) {
        throw new TechSmartValidationError("El XML del pedido no incluye CveCliente y no se pudo normalizar");
    }
    return withCveCliente;
}
function buildPedidoFromInput(pedido) {
    if (!pedido) {
        throw new TechSmartValidationError("Debes enviar xmlPedido o el objeto pedido en el body");
    }
    if (!pedido.Productos?.length) {
        throw new TechSmartValidationError("El pedido debe incluir al menos un producto TechSmart");
    }
    const defaultCliente = resolveTechSmartCveCliente();
    const pedidoNormalizado = {
        ...pedido,
        Emisor: {
            ...pedido.Emisor,
            CveCliente: pedido.Emisor.CveCliente?.trim() || defaultCliente,
        },
    };
    if (!pedidoNormalizado.Emisor.CveCliente) {
        throw new TechSmartValidationError("Falta CveCliente en el pedido TechSmart (Emisor)");
    }
    return (0, pedido_xml_builder_1.buildPedidoTMMXml)(pedidoNormalizado);
}
function extractProductosFromXml(xmlPedido) {
    const matches = [...xmlPedido.matchAll(/CodProducto="([^"]+)"/g)];
    return matches.map((match) => ({ CodProducto: match[1] || "" }));
}
async function vincularGuiaPedido(params) {
    (0, techsmart_logger_util_1.logTechSmartService)("vincularGuiaPedido", "in", {
        folioPedido: params.folioPedido,
        guiaPedido: params.guiaPedido,
        nombrePaqueteria: params.nombrePaqueteria,
        pdfLength: params.archivoPdfGuiaBase64.length,
    });
    const result = await (0, techsmart_client_1.relacionarPedidoGuia)({
        folioPedido: params.folioPedido,
        guiaPedido: params.guiaPedido,
        archivoPdfGuiaBase64: params.archivoPdfGuiaBase64,
        nombrePaqueteria: params.nombrePaqueteria,
    }, params.sessionId);
    (0, techsmart_logger_util_1.logTechSmartService)("vincularGuiaPedido", "out", { result });
    return { result };
}
async function consultarFacturaPedido(folioPedido, sessionId) {
    (0, techsmart_logger_util_1.logTechSmartService)("consultarFacturaPedido", "in", { folioPedido });
    const factura = await (0, techsmart_client_1.facturarPedido)(folioPedido, sessionId);
    (0, techsmart_logger_util_1.logTechSmartService)("consultarFacturaPedido", "out", { factura });
    return { factura };
}
async function testLogin() {
    (0, techsmart_logger_util_1.logTechSmartService)("testLogin", "in", {});
    const sessionId = await (0, techsmart_client_1.loginTechSmart)();
    const result = { sessionId, wsUrl: process.env.WS_TECHSMART_URL };
    (0, techsmart_logger_util_1.logTechSmartService)("testLogin", "out", {
        sessionId: `${String(sessionId).slice(0, 8)}...`,
        wsUrl: result.wsUrl,
    });
    return result;
}
async function obtenerDomiciliosEntrega(sessionId) {
    (0, techsmart_logger_util_1.logTechSmartService)("obtenerDomiciliosEntrega", "in", { sessionId });
    const domicilios = await (0, techsmart_client_1.getMisDomiciliosEntrega)(sessionId);
    (0, techsmart_logger_util_1.logTechSmartService)("obtenerDomiciliosEntrega", "out", domicilios);
    return domicilios;
}
function mapTechSmartPrice(existencia, usdToMxn) {
    return (0, techsmart_pricing_util_1.mapTechSmartPrice)(Number(existencia.Precio), existencia.Moneda, usdToMxn);
}
async function getTechSmartProfitMargin(idProductExt) {
    if (!idProductExt) {
        return 0;
    }
    const providerRow = await prismaClient_1.prisma.products_providers.findFirst({
        where: {
            idProductExt,
            providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
        },
        select: { profitMargin: true },
    });
    return Number(providerRow?.profitMargin ?? 0);
}
async function resolveTechSmartRetailPricing(params) {
    const originPriceMxn = mapTechSmartPrice(params.existencia, params.usdToMxn);
    const profitMargin = params.profitMargin != null
        ? Number(params.profitMargin)
        : await getTechSmartProfitMargin(params.idProductExt);
    return {
        originPriceMxn,
        price: (0, techsmart_pricing_util_1.calculateRetailPrice)(originPriceMxn, profitMargin),
        tipoCambio: params.usdToMxn > 0 ? params.usdToMxn : null,
    };
}
async function resolveTechSmartProduct(params) {
    if (params.idProduct) {
        const product = await prismaClient_1.prisma.products.findFirst({
            where: {
                idProduct: Number(params.idProduct),
                providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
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
        const product = await prismaClient_1.prisma.products.findFirst({
            where: {
                idProductExt: String(params.idProductExt),
                providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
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
async function consultarExistenciaProducto(params) {
    (0, techsmart_logger_util_1.logTechSmartService)("consultarExistenciaProducto", "in", params);
    const product = await resolveTechSmartProduct(params);
    const idProduct = Number(product.idProduct);
    const allowDbFallback = params.allowDbFallback !== false;
    const cveSucursal = params.cveSucursal ??
        (await (0, techsmart_stock_util_1.resolveTechSmartCveSucursalFromStoreId)(params.storeId));
    if (!(0, techsmart_client_1.isTechSmartWsConfigured)()) {
        const dbStock = await (0, techsmart_stock_util_1.resolveTechSmartDbStock)(idProduct, params.storeId, cveSucursal);
        if (dbStock != null) {
            console.warn(`[techsmart] WS no configurado; usando stock BD (${dbStock}) para ${product.idProductExt}.`);
            return {
                idProduct,
                idProductExt: String(product.idProductExt),
                name: product.name,
                existencia: null,
                price: null,
                stock: dbStock,
                source: "db_fallback",
            };
        }
        throw new techsmart_client_1.TechSmartWsError("[techsmart] WS no configurado y sin stock en BD para este producto", "CONFIG_ERROR");
    }
    try {
        const resolved = await (0, techsmart_product_code_service_1.resolveTechSmartExistenciaForProduct)({
            idProduct: product.idProduct,
            idProductExt: product.idProductExt,
            sku: product.sku ?? null,
            name: product.name,
        }, params.sessionId);
        const usdToMxn = await (0, exchange_rate_service_1.getUsdToMxnRate)();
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
            stock: (0, techsmart_stock_util_1.readTechSmartWsStockBySucursal)(resolved.existencia, cveSucursal),
            source: "techsmart_ws",
            wsQueryCode: resolved.wsQueryCode,
            cveSucursal,
        };
        (0, techsmart_logger_util_1.logTechSmartService)("consultarExistenciaProducto", "out", result);
        return result;
    }
    catch (error) {
        const canUseDbFallback = allowDbFallback && (0, techsmart_stock_util_1.shouldUseTechSmartDbStockFallback)(error);
        if (!canUseDbFallback) {
            if (error instanceof techsmart_client_1.TechSmartWsError &&
                error.code === "WS_BUSINESS_ERROR" &&
                !(0, techsmart_stock_util_1.isTechSmartWsCatalogMissMessage)(error.message)) {
                throw new techsmart_client_1.TechSmartWsError(`${error.message} ${(0, techsmart_product_code_service_1.buildTechSmartCatalogHint)({
                    idProduct: product.idProduct,
                    idProductExt: product.idProductExt,
                    sku: product.sku ?? null,
                    name: product.name,
                })}`, error.code);
            }
            (0, techsmart_logger_util_1.logTechSmartService)("consultarExistenciaProducto", "error", error);
            throw error;
        }
        const dbStock = await (0, techsmart_stock_util_1.resolveTechSmartDbStock)(idProduct, params.storeId, cveSucursal);
        if (dbStock == null) {
            (0, techsmart_logger_util_1.logTechSmartService)("consultarExistenciaProducto", "error", error);
            throw error;
        }
        console.warn(`[techsmart] WS falló para ${product.idProductExt}, usando stock BD (${dbStock}).`, error instanceof Error ? error.message : error);
        const fallback = {
            idProduct,
            idProductExt: String(product.idProductExt),
            name: product.name,
            existencia: null,
            price: null,
            stock: dbStock,
            source: "db_fallback",
            wsError: error instanceof techsmart_client_1.TechSmartWsError
                ? error.message
                : "Error al consultar existencia TechSmart",
        };
        (0, techsmart_logger_util_1.logTechSmartService)("consultarExistenciaProducto", "out", fallback);
        return fallback;
    }
}
async function consultarExistenciaMultiple(idProducts, sessionId) {
    (0, techsmart_logger_util_1.logTechSmartService)("consultarExistenciaMultiple", "in", { idProducts });
    const products = await validateTechSmartProducts(idProducts);
    const usdToMxn = await (0, exchange_rate_service_1.getUsdToMxnRate)();
    const results = await Promise.all(products.map(async (product) => {
        try {
            const existencia = await (0, techsmart_client_1.getExistenciaProducto)(String(product.idProductExt), sessionId);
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
                error: null,
            };
        }
        catch (error) {
            return {
                idProduct: Number(product.idProduct),
                idProductExt: product.idProductExt,
                name: product.name,
                existencia: null,
                price: null,
                stock: null,
                error: error instanceof techsmart_client_1.TechSmartWsError
                    ? error.message
                    : "Error al consultar existencia",
            };
        }
    }));
    (0, techsmart_logger_util_1.logTechSmartService)("consultarExistenciaMultiple", "out", results);
    return results;
}
async function enrichProductWithTechSmartWs(product) {
    if (Number(product.providerId) !== techsmart_constants_1.TECHSMART_PROVIDER_ID ||
        !product.idProductExt) {
        return {
            existencia: null,
            price: null,
            stock: null,
            error: null,
        };
    }
    try {
        const consultParams = {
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
        (0, techsmart_logger_util_1.logTechSmartService)("enrichProductWithTechSmartWs", "out", result);
        return result;
    }
    catch (error) {
        const result = {
            existencia: null,
            price: null,
            stock: null,
            error: error instanceof techsmart_client_1.TechSmartWsError
                ? error.message
                : "Error al consultar existencia TechSmart",
        };
        (0, techsmart_logger_util_1.logTechSmartService)("enrichProductWithTechSmartWs", "error", result);
        return result;
    }
}
//# sourceMappingURL=techsmart.service.js.map