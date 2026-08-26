"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isPrismaNapiStringError = isPrismaNapiStringError;
exports.findCatalogProductsForClient = findCatalogProductsForClient;
exports.loadProfitMarginByExtId = loadProfitMarginByExtId;
const prisma_1 = require("../../generated/prisma");
const prismaClient_1 = require("../db/prismaClient");
const product_images_util_1 = require("./product-images.util");
function isPrismaNapiStringError(error) {
    const message = String(error?.message ?? error ?? "");
    return (message.includes("Failed to convert rust") ||
        message.includes("into napi `string`"));
}
const catalogProductInclude = {
    reviews: true,
    providers: true,
    product_stock: {
        include: {
            branches: true,
        },
    },
};
function sanitizeDbText(value) {
    if (value == null || value === "")
        return null;
    return value.replace(/\u0000/g, "");
}
async function loadSanitizedTextFields(ids) {
    const extras = new Map();
    if (!ids.length)
        return extras;
    const chunkSize = 150;
    for (let index = 0; index < ids.length; index += chunkSize) {
        const chunk = ids.slice(index, index + chunkSize);
        const rows = await prismaClient_1.prisma.$queryRaw `
      SELECT
        idProduct,
        CONVERT(CAST(IFNULL(description, '') AS BINARY) USING utf8mb4) AS description,
        CONVERT(CAST(IFNULL(caracteristicas, '') AS BINARY) USING utf8mb4) AS caracteristicas,
        CONVERT(CAST(IFNULL(image_url, '') AS BINARY) USING utf8mb4) AS image_url
      FROM products
      WHERE idProduct IN (${prisma_1.Prisma.join(chunk)})
    `;
        for (const row of rows) {
            extras.set(Number(row.idProduct), {
                description: sanitizeDbText(row.description),
                caracteristicas: (0, product_images_util_1.parseMaybeJson)(sanitizeDbText(row.caracteristicas), null),
                image_url: (0, product_images_util_1.parseMaybeJson)(sanitizeDbText(row.image_url), []),
            });
        }
    }
    return extras;
}
async function findCatalogProductsSlim(where) {
    const rows = await prismaClient_1.prisma.products.findMany({
        where,
        select: {
            idProduct: true,
            idProductExt: true,
            name: true,
            price: true,
            stock: true,
            sku: true,
            upc: true,
            width: true,
            height: true,
            largo: true,
            peso: true,
            rating: true,
            categoryId: true,
            marcaId: true,
            providerId: true,
            isPC: true,
            licenseType: true,
            createdAt: true,
            active: true,
            reviews: true,
            providers: true,
            product_stock: {
                include: {
                    branches: true,
                },
            },
        },
    });
    const extras = await loadSanitizedTextFields(rows.map((row) => row.idProduct));
    return rows.map((row) => {
        const extra = extras.get(Number(row.idProduct));
        return {
            ...row,
            description: extra?.description ?? null,
            caracteristicas: extra?.caracteristicas ?? null,
            image_url: extra?.image_url ?? [],
        };
    });
}
async function findCatalogProductsById(where) {
    const idRows = await prismaClient_1.prisma.products.findMany({
        where,
        select: { idProduct: true },
    });
    const products = [];
    for (const { idProduct } of idRows) {
        try {
            const product = await prismaClient_1.prisma.products.findUnique({
                where: { idProduct },
                include: catalogProductInclude,
            });
            if (product)
                products.push(product);
        }
        catch (error) {
            console.warn(`[catalog] skipping product ${idProduct.toString()}:`, error?.message ?? error);
            try {
                const slim = await findCatalogProductsSlim({ idProduct });
                if (slim[0])
                    products.push(slim[0]);
            }
            catch {
                // skip unreadable row
            }
        }
    }
    return products;
}
async function findCatalogProductsForClient(where) {
    try {
        return await prismaClient_1.prisma.products.findMany({
            where,
            include: catalogProductInclude,
        });
    }
    catch (error) {
        if (!isPrismaNapiStringError(error))
            throw error;
        console.warn("[catalog] Prisma napi string error on products.findMany, retrying without JSON/text columns");
    }
    try {
        return await findCatalogProductsSlim(where);
    }
    catch (error) {
        if (!isPrismaNapiStringError(error))
            throw error;
        console.warn("[catalog] slim findMany also failed, loading products one by one");
    }
    return findCatalogProductsById(where);
}
async function loadProfitMarginByExtId(extIds) {
    const ids = [
        ...new Set(extIds
            .map((id) => String(id ?? "").trim())
            .filter(Boolean)),
    ];
    const margins = new Map();
    if (!ids.length)
        return margins;
    const rows = await prismaClient_1.prisma.products_providers.findMany({
        where: { idProductExt: { in: ids } },
        select: {
            idProductExt: true,
            profitMargin: true,
        },
    });
    for (const row of rows) {
        margins.set(row.idProductExt, Number(row.profitMargin ?? 0));
    }
    return margins;
}
//# sourceMappingURL=catalog-product-query.js.map