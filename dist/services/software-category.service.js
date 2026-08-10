"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SoftwareCategoryMissingError = exports.LICENSE_TYPES = exports.SOFTWARE_CATEGORY_NAME = void 0;
exports.isLicenseType = isLicenseType;
exports.parseSoftwareLicenseFilters = parseSoftwareLicenseFilters;
exports.buildSoftwareLicenseWhere = buildSoftwareLicenseWhere;
exports.buildSoftwareLicenseOrder = buildSoftwareLicenseOrder;
exports.getSoftwareCategory = getSoftwareCategory;
const prismaClient_1 = require("../db/prismaClient");
exports.SOFTWARE_CATEGORY_NAME = "SOFTWARE";
exports.LICENSE_TYPES = ["windows", "antivirus", "office"];
function isLicenseType(value) {
    return exports.LICENSE_TYPES.includes(String(value).toLowerCase());
}
function parseSoftwareLicenseFilters(query) {
    const normalizedSearch = String(query.search || "").trim().slice(0, 100);
    const rawMarcaId = String(query.marcaId || "").trim();
    const parsedMarcaId = rawMarcaId ? Number(rawMarcaId) : undefined;
    if (parsedMarcaId !== undefined &&
        (!Number.isSafeInteger(parsedMarcaId) || parsedMarcaId <= 0)) {
        throw new Error("La marca solicitada es inválida");
    }
    const order = query.order === "1"
        ? "price-desc"
        : query.order === "2"
            ? "price-asc"
            : "default";
    return {
        ...(normalizedSearch.length >= 3 ? { search: normalizedSearch } : {}),
        ...(parsedMarcaId !== undefined ? { marcaId: parsedMarcaId } : {}),
        order,
    };
}
function buildSoftwareLicenseWhere({ categoryId, providerId, type, filters = {}, }) {
    const searchFilter = filters.search
        ? {
            OR: [
                { name: { contains: filters.search } },
                { description: { contains: filters.search } },
                { sku: { contains: filters.search } },
                { upc: { contains: filters.search } },
                { marca: { name: { contains: filters.search } } },
            ],
        }
        : undefined;
    return {
        categoryId,
        providerId,
        ...(type ? { licenseType: type } : { licenseType: { not: null } }),
        ...(filters.marcaId ? { marcaId: BigInt(filters.marcaId) } : {}),
        active: 1,
        stock: { gt: 0 },
        AND: [
            { OR: [{ isPC: 0 }, { isPC: null }] },
            ...(searchFilter ? [searchFilter] : []),
        ],
    };
}
function buildSoftwareLicenseOrder(order) {
    if (order === "price-desc")
        return [{ price: "desc" }, { idProduct: "desc" }];
    if (order === "price-asc")
        return [{ price: "asc" }, { idProduct: "desc" }];
    return [{ idProduct: "desc" }];
}
class SoftwareCategoryMissingError extends Error {
    constructor() {
        super(`La categoría ${exports.SOFTWARE_CATEGORY_NAME} no existe. Agrégala en la tabla categories (migración 20260807_software_licenses).`);
        this.name = "SoftwareCategoryMissingError";
    }
}
exports.SoftwareCategoryMissingError = SoftwareCategoryMissingError;
/** Solo lectura. La categoría se inserta por migración / SQL manual. */
async function getSoftwareCategory() {
    const existing = await prismaClient_1.prisma.categories.findFirst({
        where: { name: exports.SOFTWARE_CATEGORY_NAME },
    });
    if (!existing) {
        throw new SoftwareCategoryMissingError();
    }
    return existing;
}
//# sourceMappingURL=software-category.service.js.map