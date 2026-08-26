"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recalculateProviderCatalog = recalculateProviderCatalog;
exports.recalculateAllProviderCatalogs = recalculateAllProviderCatalogs;
const prismaClient_1 = require("../db/prismaClient");
const techsmart_constants_1 = require("../constants/techsmart.constants");
const branches_constants_1 = require("../constants/branches.constants");
const exchange_rate_service_1 = require("./exchange-rate.service");
const techsmart_pricing_util_1 = require("./techsmart/techsmart-pricing.util");
const ftp_catalog_service_1 = require("./ftp-catalog.service");
const branch_stock_service_1 = require("./branch-stock.service");
const catalog_cache_service_1 = require("./catalog-cache.service");
function buildTechSmartBranchHint(stock) {
    if (!stock || typeof stock !== "object") {
        return {};
    }
    return Object.fromEntries(Object.entries(stock).map(([name, value]) => [name, Number(value) || 0]));
}
function buildDicotechBranchHint(disponibilidad) {
    const allowed = (0, branches_constants_1.getAllowedBranchNames)(branches_constants_1.DICOTECH_PROVIDER_ID);
    const hint = {};
    if (!disponibilidad || typeof disponibilidad !== "object") {
        return hint;
    }
    for (const [nombre, data] of Object.entries(disponibilidad)) {
        if (!allowed.includes(nombre)) {
            continue;
        }
        const qty = Number(data?._ ?? 0);
        hint[nombre] = Number.isFinite(qty) ? qty : 0;
    }
    return hint;
}
function sumBranchHint(hint) {
    return Object.values(hint).reduce((acc, qty) => acc + Math.max(0, Number(qty) || 0), 0);
}
async function updatePublishedProduct(params) {
    const product = await prismaClient_1.prisma.products.findFirst({
        where: {
            providerId: params.providerId,
            active: 1,
            OR: [
                { idProductExt: params.idProductExt },
                { sku: params.idProductExt },
            ],
        },
        select: { idProduct: true },
    });
    if (!product) {
        params.stats.productsSkipped += 1;
        return;
    }
    const retailPrice = (0, techsmart_pricing_util_1.calculateRetailPrice)(params.basePriceMxn, params.profitMargin);
    await prismaClient_1.prisma.products.update({
        where: { idProduct: product.idProduct },
        data: {
            price: retailPrice,
            stock: Math.max(0, Math.floor(params.aggregateStock)),
        },
    });
    await (0, branch_stock_service_1.reconcileProductBranchStock)(Number(product.idProduct), params.providerId, params.aggregateStock, params.branchStockHint, { forceBranchHint: true });
    params.stats.productsUpdated += 1;
    params.stats.branchStockUpdated += 1;
}
async function syncTechSmartCatalog(tipoCambio, stats) {
    const ftpItems = await (0, ftp_catalog_service_1.fetchTechSmartFtpCatalog)();
    const ftpByClave = new Map(ftpItems.map((item) => [String(item.clave), item]));
    stats.catalogRows = ftpItems.length;
    const providerRows = await prismaClient_1.prisma.products_providers.findMany({
        where: { providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID },
    });
    await (0, branch_stock_service_1.ensureProviderBranches)(techsmart_constants_1.TECHSMART_PROVIDER_ID);
    for (const row of providerRows) {
        const clave = String(row.idProductExt || "").trim();
        const ftpItem = ftpByClave.get(clave);
        if (!ftpItem) {
            stats.providersSkipped += 1;
            stats.errors.push(`TechSmart ${clave}: no encontrado en FTP (products_providers sin actualizar)`);
            continue;
        }
        const inUsd = (0, techsmart_pricing_util_1.isUsdMoneda)(ftpItem.moneda);
        const basePriceMxn = (0, techsmart_pricing_util_1.resolveOriginPriceMxn)({
            precio: Number(ftpItem.precio),
            moneda: ftpItem.moneda,
            usdToMxn: tipoCambio,
        });
        const profitMargin = Number(row.profitMargin ?? 0);
        const branchStockHint = buildTechSmartBranchHint(ftpItem.stock);
        const aggregateStock = Math.max(Number(ftpItem.disponible) || 0, sumBranchHint(branchStockHint));
        await prismaClient_1.prisma.products_providers.update({
            where: { idProductProvider: row.idProductProvider },
            data: {
                price: basePriceMxn,
                dolares: inUsd ? 1 : 0,
                stock: aggregateStock,
                sku: ftpItem.codigo_fabricante
                    ? String(ftpItem.codigo_fabricante)
                    : row.sku,
                name: row.name || ftpItem.descripcion,
                peso: ftpItem.peso != null ? Number(ftpItem.peso) : row.peso,
                width: ftpItem.ancho != null ? Number(ftpItem.ancho) : row.width,
                height: ftpItem.alto != null ? Number(ftpItem.alto) : row.height,
                largo: ftpItem.largo != null ? Number(ftpItem.largo) : row.largo,
                upc: ftpItem.codigoUPC ? String(ftpItem.codigoUPC) : row.upc,
            },
        });
        stats.providersUpdated += 1;
        try {
            await updatePublishedProduct({
                idProductExt: clave,
                providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
                basePriceMxn,
                profitMargin,
                aggregateStock,
                branchStockHint,
                stats,
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            stats.errors.push(`TechSmart producto publicado ${clave}: ${message}`);
        }
    }
}
async function syncDicotechCatalog(tipoCambio, stats) {
    const ftpItems = await (0, ftp_catalog_service_1.fetchDicotechFtpCatalog)();
    const ftpByClave = new Map(ftpItems.map((item) => [String(item.Clave), item]));
    stats.catalogRows = ftpItems.length;
    const providerRows = await prismaClient_1.prisma.products_providers.findMany({
        where: { providerId: branches_constants_1.DICOTECH_PROVIDER_ID },
    });
    await (0, branch_stock_service_1.ensureProviderBranches)(branches_constants_1.DICOTECH_PROVIDER_ID);
    for (const row of providerRows) {
        const clave = String(row.idProductExt || "").trim();
        const ftpItem = ftpByClave.get(clave);
        if (!ftpItem) {
            stats.providersSkipped += 1;
            stats.errors.push(`Dicotech ${clave}: no encontrado en FTP (products_providers sin actualizar)`);
            continue;
        }
        const inUsd = (0, techsmart_pricing_util_1.isUsdMoneda)(ftpItem.Moneda);
        const basePriceMxn = (0, techsmart_pricing_util_1.resolveOriginPriceMxn)({
            precio: Number(ftpItem.Precio),
            moneda: ftpItem.Moneda,
            usdToMxn: tipoCambio,
        });
        const branchStockHint = buildDicotechBranchHint(ftpItem.Disponibilidad);
        const aggregateStock = sumBranchHint(branchStockHint);
        const profitMargin = Number(row.profitMargin ?? 0);
        await prismaClient_1.prisma.products_providers.update({
            where: { idProductProvider: row.idProductProvider },
            data: {
                price: basePriceMxn,
                dolares: inUsd ? 1 : 0,
                stock: aggregateStock,
                sku: ftpItem.UPC ? String(ftpItem.UPC) : row.sku,
                name: row.name || ftpItem.Descripcion,
                upc: ftpItem.UPC ? String(ftpItem.UPC) : row.upc,
            },
        });
        stats.providersUpdated += 1;
        try {
            await updatePublishedProduct({
                idProductExt: clave,
                providerId: branches_constants_1.DICOTECH_PROVIDER_ID,
                basePriceMxn,
                profitMargin,
                aggregateStock,
                branchStockHint,
                stats,
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            stats.errors.push(`Dicotech producto publicado ${clave}: ${message}`);
        }
    }
}
async function recalculateProviderCatalog(providerId, tipoCambio) {
    const stats = {
        providerId,
        tipoCambio: null,
        catalogRows: 0,
        providersUpdated: 0,
        providersSkipped: 0,
        productsUpdated: 0,
        productsSkipped: 0,
        branchStockUpdated: 0,
        errors: [],
    };
    const rate = tipoCambio ?? (await (0, exchange_rate_service_1.getUsdToMxnRate)());
    if (rate <= 0) {
        throw new Error("No se pudo obtener el tipo de cambio BBVA (Venta + 0.20). Configura BBVA_USD_MXN_FALLBACK.");
    }
    if (providerId === techsmart_constants_1.TECHSMART_PROVIDER_ID) {
        stats.tipoCambio = rate;
        await syncTechSmartCatalog(rate, stats);
        return stats;
    }
    if (providerId === branches_constants_1.DICOTECH_PROVIDER_ID) {
        stats.tipoCambio = rate;
        await syncDicotechCatalog(rate, stats);
        return stats;
    }
    throw new Error(`Proveedor ${providerId} no soportado para recálculo masivo`);
}
async function recalculateAllProviderCatalogs() {
    const tipoCambio = await (0, exchange_rate_service_1.getUsdToMxnRate)();
    if (tipoCambio <= 0) {
        throw new Error("No se pudo obtener el tipo de cambio BBVA (Venta + 0.20). Configura BBVA_USD_MXN_FALLBACK.");
    }
    const techsmart = await recalculateProviderCatalog(techsmart_constants_1.TECHSMART_PROVIDER_ID, tipoCambio);
    const dicotech = await recalculateProviderCatalog(branches_constants_1.DICOTECH_PROVIDER_ID, tipoCambio);
    await (0, catalog_cache_service_1.invalidateCatalogCache)();
    return [techsmart, dicotech];
}
//# sourceMappingURL=catalog-sync.service.js.map