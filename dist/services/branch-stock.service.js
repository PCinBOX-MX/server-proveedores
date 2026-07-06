"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureProviderBranches = ensureProviderBranches;
exports.reconcileProductBranchStock = reconcileProductBranchStock;
exports.mapProductStockForResponse = mapProductStockForResponse;
exports.reconcileAllProviderProductsLocally = reconcileAllProviderProductsLocally;
const prismaClient_1 = require("../db/prismaClient");
const branches_constants_1 = require("../constants/branches.constants");
const techsmart_constants_1 = require("../constants/techsmart.constants");
function distributeStock(total, branchCount) {
    if (branchCount <= 0)
        return [];
    const safeTotal = Math.max(0, Math.floor(Number(total) || 0));
    const base = Math.floor(safeTotal / branchCount);
    const remainder = safeTotal % branchCount;
    return Array.from({ length: branchCount }, (_, index) => index < remainder ? base + 1 : base);
}
async function ensureProviderBranches(providerId) {
    const names = (0, branches_constants_1.getAllowedBranchNames)(providerId);
    if (!names.length)
        return;
    for (const name of names) {
        const existing = await prismaClient_1.prisma.branches.findFirst({
            where: { providerId, name },
        });
        if (existing)
            continue;
        await prismaClient_1.prisma.branches.create({
            data: {
                name,
                providerId,
                city: name,
            },
        });
    }
}
async function upsertProductStockRow(productId, branchId, stock) {
    const existing = await prismaClient_1.prisma.product_stock.findFirst({
        where: { productId, branchId },
    });
    if (existing) {
        await prismaClient_1.prisma.product_stock.update({
            where: { idProductStock: existing.idProductStock },
            data: { stock },
        });
        return;
    }
    await prismaClient_1.prisma.product_stock.create({
        data: {
            productId,
            branchId,
            stock,
        },
    });
}
/**
 * Alinea product_stock con products.stock cuando las sucursales locales están en 0
 * pero el agregado del producto sí tiene existencia (caso típico en local).
 */
async function reconcileProductBranchStock(productId, providerId, aggregateStock, branchStockHint, options) {
    const allowedNames = (0, branches_constants_1.getAllowedBranchNames)(providerId);
    if (!allowedNames.length)
        return [];
    await ensureProviderBranches(providerId);
    const branches = await prismaClient_1.prisma.branches.findMany({
        where: {
            providerId,
            name: { in: allowedNames },
        },
        orderBy: { name: "asc" },
    });
    if (!branches.length)
        return [];
    const existingRows = await prismaClient_1.prisma.product_stock.findMany({
        where: { productId },
        include: { branches: true },
    });
    const allowedBranchIds = new Set(branches.map((b) => Number(b.idBranche)));
    const relevantRows = existingRows.filter((row) => allowedBranchIds.has(Number(row.branchId)) &&
        allowedNames.includes(row.branches?.name || ""));
    const sumRelevant = relevantRows.reduce((acc, row) => acc + Number(row.stock ?? 0), 0);
    const aggregate = Math.max(0, Math.floor(Number(aggregateStock) || 0));
    const maxAnyBranchStock = existingRows.reduce((max, row) => Math.max(max, Number(row.stock ?? 0)), 0);
    const sourceStock = Math.max(aggregate, maxAnyBranchStock);
    const hintEntries = branchStockHint
        ? Object.entries(branchStockHint).filter(([name]) => allowedNames.includes(name))
        : [];
    const shouldApplyHint = options?.forceBranchHint
        ? !!branchStockHint && Object.keys(branchStockHint).length > 0
        : hintEntries.some(([, qty]) => Number(qty) > 0);
    const isLocalEnv = (0, branches_constants_1.getBranchEnvKey)() === "local";
    const shouldDistributeAggregate = !shouldApplyHint &&
        sourceStock > 0 &&
        (sumRelevant <= 0 || (isLocalEnv && sumRelevant !== sourceStock));
    if (shouldApplyHint) {
        for (const branch of branches) {
            const branchName = branch.name || "";
            const stock = Math.max(0, Number(branchStockHint?.[branchName] ?? 0));
            await upsertProductStockRow(productId, Number(branch.idBranche), stock);
        }
    }
    else if (shouldDistributeAggregate) {
        const distribution = distributeStock(sourceStock, branches.length);
        await Promise.all(branches.map((branch, index) => upsertProductStockRow(productId, Number(branch.idBranche), distribution[index] ?? 0)));
    }
    else if (sumRelevant > 0 && aggregate !== sumRelevant && !isLocalEnv) {
        await prismaClient_1.prisma.products.update({
            where: { idProduct: productId },
            data: { stock: sumRelevant },
        });
    }
    const refreshed = await prismaClient_1.prisma.product_stock.findMany({
        where: {
            productId,
            branchId: { in: branches.map((b) => b.idBranche) },
        },
        include: { branches: true },
        orderBy: { branchId: "asc" },
    });
    const branchTotal = refreshed.reduce((acc, row) => acc + Number(row.stock ?? 0), 0);
    if (branchTotal > 0) {
        await prismaClient_1.prisma.products.update({
            where: { idProduct: productId },
            data: { stock: branchTotal },
        });
    }
    return refreshed;
}
function mapProductStockForResponse(rows, providerId) {
    const allowedNames = new Set((0, branches_constants_1.getPurchasableBranchNames)(providerId));
    return rows
        .filter((row) => allowedNames.has(row.branches?.name || ""))
        .map((productStock) => ({
        ...productStock,
        idProductStock: Number(productStock.idProductStock),
        branchId: Number(productStock.branchId),
        productId: Number(productStock.productId),
        stock: Number(productStock.stock ?? 0),
        branches: {
            ...productStock.branches,
            idBranche: Number(productStock.branches.idBranche),
            name: productStock.branches.name,
            providerId: Number(productStock.branches.providerId),
            city: productStock.branches.city,
        },
    }));
}
async function reconcileAllProviderProductsLocally() {
    if ((0, branches_constants_1.getBranchEnvKey)() !== "local") {
        throw new Error("Este script solo debe ejecutarse con NODE_ENV=local");
    }
    await ensureProviderBranches(techsmart_constants_1.TECHSMART_PROVIDER_ID);
    await ensureProviderBranches(branches_constants_1.DICOTECH_PROVIDER_ID);
    const products = await prismaClient_1.prisma.products.findMany({
        where: {
            providerId: { in: [techsmart_constants_1.TECHSMART_PROVIDER_ID, branches_constants_1.DICOTECH_PROVIDER_ID] },
            active: 1,
        },
        select: {
            idProduct: true,
            providerId: true,
            stock: true,
        },
    });
    let techsmart = 0;
    let dicotech = 0;
    for (const product of products) {
        const providerId = Number(product.providerId);
        await reconcileProductBranchStock(Number(product.idProduct), providerId, Number(product.stock ?? 0));
        if (providerId === techsmart_constants_1.TECHSMART_PROVIDER_ID)
            techsmart += 1;
        if (providerId === branches_constants_1.DICOTECH_PROVIDER_ID)
            dicotech += 1;
    }
    return { techsmart, dicotech };
}
//# sourceMappingURL=branch-stock.service.js.map