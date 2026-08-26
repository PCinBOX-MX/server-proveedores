"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DICOTECH_BRANCH_DISPLAY = exports.DICOTECH_EXTERNAL_STORE_BY_NAME = exports.DICOTECH_BRANCH_NAMES_BY_ENV = exports.TECHSMART_WEB_SERVICE_BRANCH_NAMES = exports.TECHSMART_DISABLED_BRANCH_NAMES = exports.TECHSMART_BRANCH_NAMES = exports.DICOTECH_PROVIDER_ID = void 0;
exports.normalizeBranchName = normalizeBranchName;
exports.isTechSmartBranchDisabled = isTechSmartBranchDisabled;
exports.usesTechSmartWebService = usesTechSmartWebService;
exports.getBranchEnvKey = getBranchEnvKey;
exports.getAllowedBranchNames = getAllowedBranchNames;
exports.getPurchasableBranchNames = getPurchasableBranchNames;
const techsmart_constants_1 = require("./techsmart.constants");
const core_1 = require("@pcinbox/core");
Object.defineProperty(exports, "DICOTECH_PROVIDER_ID", { enumerable: true, get: function () { return core_1.DICOTECH_PROVIDER_ID; } });
/** Sucursales TechSmart visibles y comprables. */
exports.TECHSMART_BRANCH_NAMES = ["GDL", "CDMX"];
/** Sucursales TechSmart no disponibles para compra. */
exports.TECHSMART_DISABLED_BRANCH_NAMES = [];
/** Ninguna sucursal TechSmart usa el webservice (stock y pedido son locales). */
exports.TECHSMART_WEB_SERVICE_BRANCH_NAMES = [];
function normalizeBranchName(name) {
    return String(name || "").trim().toUpperCase();
}
function isTechSmartBranchDisabled(branchName) {
    return exports.TECHSMART_DISABLED_BRANCH_NAMES.includes(normalizeBranchName(branchName));
}
function usesTechSmartWebService(branchName) {
    return exports.TECHSMART_WEB_SERVICE_BRANCH_NAMES.includes(normalizeBranchName(branchName));
}
exports.DICOTECH_BRANCH_NAMES_BY_ENV = {
    local: ["santafe", "leon2"],
    prod: ["santafe", "leon2"],
};
exports.DICOTECH_EXTERNAL_STORE_BY_NAME = {
    Arboledas: 4,
    dicotech: 1,
    Zacatecas: 3,
    gdl: 16,
    dicoags2: 26,
    leon: 7,
    leon2: 30,
    talentland: 22,
    pn: 35,
    santafe: 34,
};
exports.DICOTECH_BRANCH_DISPLAY = {
    santafe: "PCinBOX-SFD",
    leon2: "PCinBOX-León",
    dicoags2: "PCinBOX-AG2D",
    Arboledas: "PCinBOX-AGD",
    gdl: "PCinBOX-GDL",
};
function getBranchEnvKey() {
    return process.env.NODE_ENV === "local" ? "local" : "prod";
}
function getAllowedBranchNames(providerId) {
    if (providerId === core_1.DICOTECH_PROVIDER_ID) {
        return exports.DICOTECH_BRANCH_NAMES_BY_ENV[getBranchEnvKey()] ?? [];
    }
    if (providerId === techsmart_constants_1.TECHSMART_PROVIDER_ID) {
        return [...exports.TECHSMART_BRANCH_NAMES];
    }
    return [];
}
/** Sucursales que el cliente puede elegir en checkout. */
function getPurchasableBranchNames(providerId) {
    const allowed = getAllowedBranchNames(providerId);
    if (providerId === techsmart_constants_1.TECHSMART_PROVIDER_ID) {
        return allowed.filter((name) => !isTechSmartBranchDisabled(name));
    }
    return allowed;
}
//# sourceMappingURL=branches.constants.js.map