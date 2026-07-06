"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateTechSmartStockForCheckoutItems = validateTechSmartStockForCheckoutItems;
exports.validateTechSmartStockForOrderSales = validateTechSmartStockForOrderSales;
const techsmart_constants_1 = require("../../constants/techsmart.constants");
const branches_constants_1 = require("../../constants/branches.constants");
const prismaClient_1 = require("../../db/prismaClient");
const techsmart_service_1 = require("./techsmart.service");
const techsmart_service_2 = require("./techsmart.service");
const techsmart_logger_util_1 = require("../../utils/techsmart-logger.util");
const techsmart_stock_util_1 = require("./techsmart-stock.util");
async function validateTechSmartStockForCheckoutItems(items, options = {}) {
    (0, techsmart_logger_util_1.logTechSmartService)("validateTechSmartStockForCheckoutItems", "in", {
        itemCount: items.length,
        items,
        strictWsStock: options.strictWsStock ?? (0, techsmart_stock_util_1.shouldUseStrictTechSmartWsStock)(),
        remapDisabledBranches: options.remapDisabledBranches === true,
    });
    const techSmartItems = items.filter((item) => Number(item.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID);
    if (techSmartItems.length === 0) {
        return;
    }
    const storeIds = [
        ...new Set(techSmartItems
            .map((item) => item.storeId != null && item.storeId !== ""
            ? Number(item.storeId)
            : null)
            .filter((id) => id != null && Number.isFinite(id))),
    ];
    const branchNameById = new Map();
    if (storeIds.length > 0) {
        const branches = await prismaClient_1.prisma.branches.findMany({
            where: { idBranche: { in: storeIds } },
            select: { idBranche: true, name: true },
        });
        for (const branch of branches) {
            if (branch.name) {
                branchNameById.set(Number(branch.idBranche), branch.name);
            }
        }
        for (const item of techSmartItems) {
            if (item.storeId == null || item.storeId === "") {
                continue;
            }
            const branchName = branchNameById.get(Number(item.storeId));
            if ((0, branches_constants_1.isTechSmartBranchDisabled)(branchName)) {
                if (options.remapDisabledBranches) {
                    continue;
                }
                throw new techsmart_service_2.TechSmartValidationError("La sucursal CDMX no está disponible para compras de productos TechSmart.");
            }
        }
    }
    const errors = [];
    for (const item of techSmartItems) {
        const quantity = Number(item.quantity);
        let cveSucursal = item.storeId != null && item.storeId !== ""
            ? (0, techsmart_stock_util_1.mapBranchNameToCveSucursal)(branchNameById.get(Number(item.storeId)))
            : await (0, techsmart_stock_util_1.resolveTechSmartCveSucursalFromStoreId)(item.storeId);
        if (options.remapDisabledBranches &&
            item.storeId != null &&
            (0, branches_constants_1.isTechSmartBranchDisabled)(branchNameById.get(Number(item.storeId)))) {
            cveSucursal = process.env.TECHSMART_CVE_SUCURSAL_DEFAULT || "GDL";
        }
        try {
            const data = await (0, techsmart_service_1.consultarExistenciaProducto)({
                idProduct: Number(item.idProduct),
                storeId: item.storeId ?? null,
                cveSucursal,
                allowDbFallback: options.strictWsStock !== true,
            });
            const stock = Number(data.stock);
            if (!Number.isFinite(stock) || stock < quantity) {
                errors.push(`${data.name || data.idProductExt}: existencia ${stock} en ${cveSucursal}, solicitado ${quantity}`);
            }
        }
        catch (error) {
            const message = error instanceof techsmart_service_2.TechSmartValidationError
                ? error.message
                : error instanceof Error
                    ? error.message
                    : "Error al consultar existencia";
            errors.push(`${item.idProductExt || item.idProduct}: ${message}`);
        }
    }
    if (errors.length > 0) {
        const message = `Stock TechSmart insuficiente o no disponible: ${errors.join("; ")}`;
        (0, techsmart_logger_util_1.logTechSmartService)("validateTechSmartStockForCheckoutItems", "error", {
            message,
            errors,
        });
        throw new techsmart_service_2.TechSmartValidationError(message);
    }
    (0, techsmart_logger_util_1.logTechSmartService)("validateTechSmartStockForCheckoutItems", "out", {
        ok: true,
        validated: techSmartItems.length,
    });
}
async function validateTechSmartStockForOrderSales(sales, options = {}) {
    (0, techsmart_logger_util_1.logTechSmartService)("validateTechSmartStockForOrderSales", "in", {
        salesCount: sales.length,
        strictWsStock: options.strictWsStock ?? (0, techsmart_stock_util_1.shouldUseStrictTechSmartWsStock)(),
    });
    const techSmartSales = sales.filter((sale) => Number(sale.products.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID);
    if (techSmartSales.length === 0) {
        return;
    }
    await validateTechSmartStockForCheckoutItems(techSmartSales.map((sale) => ({
        idProduct: Number(sale.products.idProduct),
        idProductExt: sale.products.idProductExt,
        quantity: Number(sale.quantity || 1),
        providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
        storeId: sale.shipments?.storeId ?? null,
    })), {
        ...options,
        remapDisabledBranches: options.remapDisabledBranches ?? true,
    });
    (0, techsmart_logger_util_1.logTechSmartService)("validateTechSmartStockForOrderSales", "out", { ok: true });
}
//# sourceMappingURL=stock-validation.service.js.map