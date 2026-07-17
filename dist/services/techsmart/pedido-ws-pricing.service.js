"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyTechSmartWsPricingToPedido = applyTechSmartWsPricingToPedido;
const techsmart_constants_1 = require("../../constants/techsmart.constants");
const prismaClient_1 = require("../../db/prismaClient");
const techsmart_product_code_service_1 = require("./techsmart-product-code.service");
const techsmart_stock_util_1 = require("./techsmart-stock.util");
const techsmart_service_1 = require("./techsmart.service");
const IVA_RATE = 0.16;
function roundMoney(value) {
    return value.toFixed(2);
}
function normalizeWsCurrency(moneda) {
    const raw = String(moneda || "MXN").toUpperCase();
    if (raw.includes("USD") || raw.includes("DOLAR") || raw === "1") {
        return "USD";
    }
    return "MXN";
}
function mapCurrencyToPedidoCode(currency) {
    return currency === "USD" ? "1" : "0";
}
async function findTechSmartProductForPedido(codigo) {
    const product = await prismaClient_1.prisma.products.findFirst({
        where: {
            providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
            OR: [{ idProductExt: codigo }, { sku: codigo }],
        },
        select: {
            idProduct: true,
            idProductExt: true,
            sku: true,
            name: true,
        },
    });
    if (!product) {
        return null;
    }
    const providerRow = await prismaClient_1.prisma.products_providers.findFirst({
        where: {
            providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
            OR: [
                { idProductExt: product.idProductExt ?? codigo },
                { idProductExt: codigo },
            ],
        },
        select: {
            price: true,
            dolares: true,
        },
    });
    return {
        ...product,
        providerBasePrice: providerRow?.price != null ? Number(providerRow.price) : null,
        providerIsUsd: Number(providerRow?.dolares) === 1,
    };
}
/** Alinea Moneda y Precio del XML con fnExistenciaProducto; fallback BD usa products_providers.price (base). */
async function applyTechSmartWsPricingToPedido(pedido, sessionId, allowDbFallback = false) {
    const currencies = new Set();
    const productos = [];
    for (const producto of pedido.Productos) {
        const codigo = String(producto.CodProducto);
        const dbProduct = await findTechSmartProductForPedido(codigo);
        try {
            const resolved = await (0, techsmart_product_code_service_1.resolveTechSmartExistenciaForProduct)({
                ...(dbProduct?.idProduct != null
                    ? { idProduct: dbProduct.idProduct }
                    : {}),
                idProductExt: dbProduct?.idProductExt ?? codigo,
                sku: dbProduct?.sku ?? null,
                name: dbProduct?.name ?? null,
            }, sessionId);
            const existencia = resolved.existencia;
            const currency = normalizeWsCurrency(existencia.Moneda);
            currencies.add(currency);
            productos.push({
                ...producto,
                CodProducto: resolved.orderCodProducto,
                Precio: roundMoney(Number(existencia.Precio)),
            });
        }
        catch (error) {
            if (!allowDbFallback || !(0, techsmart_stock_util_1.shouldUseTechSmartDbStockFallback)(error) || !dbProduct) {
                throw error;
            }
            const codProducto = dbProduct?.idProductExt && !(0, techsmart_product_code_service_1.isTechSmartPlaceholderGsku)(dbProduct.idProductExt)
                ? dbProduct.idProductExt
                : codigo;
            const fallbackPrice = dbProduct.providerBasePrice != null &&
                Number.isFinite(dbProduct.providerBasePrice)
                ? dbProduct.providerBasePrice
                : Number(producto.Precio);
            const fallbackCurrency = dbProduct.providerIsUsd
                ? "USD"
                : "MXN";
            currencies.add(fallbackCurrency);
            productos.push({
                ...producto,
                CodProducto: codProducto,
                Precio: roundMoney(fallbackPrice),
            });
        }
    }
    if (currencies.size > 1) {
        throw new techsmart_service_1.TechSmartValidationError("No se pueden mezclar productos USD y MXN en un mismo pedido TechSmart.");
    }
    const currency = [...currencies][0] ?? "MXN";
    const subTotal = productos.reduce((sum, item) => sum + Number(item.Precio) * Number(item.Cantidad), 0);
    const impuesto = subTotal * IVA_RATE;
    return {
        ...pedido,
        Moneda: mapCurrencyToPedidoCode(currency),
        Productos: productos,
        SubTotalPedido: roundMoney(subTotal),
        Impuesto: roundMoney(impuesto),
        TotalPedido: roundMoney(subTotal + impuesto),
    };
}
//# sourceMappingURL=pedido-ws-pricing.service.js.map