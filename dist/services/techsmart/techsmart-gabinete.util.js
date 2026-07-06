"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isGabineteByCatalog = isGabineteByCatalog;
exports.isTechSmartGabineteProduct = isTechSmartGabineteProduct;
exports.countTechSmartGabineteUnits = countTechSmartGabineteUnits;
const techsmart_constants_1 = require("../../constants/techsmart.constants");
function isGabineteByCatalog(product) {
    const categoryName = String(product.categories?.name || "").toLowerCase();
    if (categoryName.includes("gabinete")) {
        return true;
    }
    const haystack = `${product.name} ${product.sku || ""} ${product.description || ""}`.toLowerCase();
    return haystack.includes("gabinete");
}
/** Solo gabinetes del proveedor TechSmart (providerId 2). */
function isTechSmartGabineteProduct(product) {
    if (Number(product.providerId) !== techsmart_constants_1.TECHSMART_PROVIDER_ID) {
        return false;
    }
    return isGabineteByCatalog(product);
}
function countTechSmartGabineteUnits(products) {
    return products.reduce((sum, product) => {
        if (!isTechSmartGabineteProduct(product)) {
            return sum;
        }
        return sum + Math.max(1, Number(product.quantity || 1));
    }, 0);
}
//# sourceMappingURL=techsmart-gabinete.util.js.map