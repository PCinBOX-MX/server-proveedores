"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const software_category_service_1 = require("./software-category.service");
(0, node_test_1.default)("normaliza el contrato de categoría y tipos de licencia", () => {
    strict_1.default.equal(software_category_service_1.SOFTWARE_CATEGORY_NAME, "SOFTWARE");
    strict_1.default.deepEqual(software_category_service_1.LICENSE_TYPES, ["windows", "antivirus", "office"]);
    strict_1.default.equal((0, software_category_service_1.isLicenseType)("WINDOWS"), true);
    strict_1.default.equal((0, software_category_service_1.isLicenseType)("antivirus"), true);
    strict_1.default.equal((0, software_category_service_1.isLicenseType)("office"), true);
    strict_1.default.equal((0, software_category_service_1.isLicenseType)("hardware"), false);
    const missing = new software_category_service_1.SoftwareCategoryMissingError();
    strict_1.default.equal(missing.name, "SoftwareCategoryMissingError");
    strict_1.default.match(missing.message, /SOFTWARE/);
});
(0, node_test_1.default)("normaliza búsqueda, marca y orden de precio", () => {
    strict_1.default.deepEqual((0, software_category_service_1.parseSoftwareLicenseFilters)({
        search: "  Microsoft 365 ",
        marcaId: "12",
        order: "2",
    }), {
        search: "Microsoft 365",
        marcaId: 12,
        order: "price-asc",
    });
    strict_1.default.deepEqual((0, software_category_service_1.parseSoftwareLicenseFilters)({ search: "ab", order: "1" }), {
        order: "price-desc",
    });
    strict_1.default.throws(() => (0, software_category_service_1.parseSoftwareLicenseFilters)({ marcaId: "invalid" }), /marca solicitada es inválida/);
});
(0, node_test_1.default)("construye filtros base y orden determinista para licencias", () => {
    const where = (0, software_category_service_1.buildSoftwareLicenseWhere)({
        categoryId: 9n,
        providerId: 1n,
        type: "windows",
        filters: { search: "Pro", marcaId: 5 },
    });
    strict_1.default.equal(where.categoryId, 9n);
    strict_1.default.equal(where.providerId, 1n);
    strict_1.default.equal(where.licenseType, "windows");
    strict_1.default.equal(where.marcaId, 5n);
    strict_1.default.ok(Array.isArray(where.AND));
    strict_1.default.deepEqual((0, software_category_service_1.buildSoftwareLicenseOrder)("price-desc"), [
        { price: "desc" },
        { idProduct: "desc" },
    ]);
    strict_1.default.deepEqual((0, software_category_service_1.buildSoftwareLicenseOrder)("price-asc"), [
        { price: "asc" },
        { idProduct: "desc" },
    ]);
});
//# sourceMappingURL=software-category.service.test.js.map