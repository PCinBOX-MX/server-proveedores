"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("../../config/loadEnv");
const core_1 = require("@pcinbox/core");
const proveedores = {
    [core_1.PCINBOX_PROVIDER_ID]: {
        id: core_1.PCINBOX_PROVIDER_ID,
        type: "db",
        nameDB: "pcinbox_db",
        nameProvider: "PCInBOX",
    },
    [core_1.TECHSMART_PROVIDER_ID]: {
        id: core_1.TECHSMART_PROVIDER_ID,
        type: "ftp",
        credentials: {
            user: process.env.USER_FTP,
            pass: process.env.PASSWORD_FTP,
            host: process.env.SERVER_FTP,
        },
        nameProvider: "TechSmart",
    },
    [core_1.DICOTECH_PROVIDER_ID]: {
        id: core_1.DICOTECH_PROVIDER_ID,
        type: "api",
        ...(process.env.DICOTECH_API_URL
            ? { endpoint: process.env.DICOTECH_API_URL }
            : {}),
        nameProvider: "Dicotech",
    },
};
exports.default = proveedores;
//# sourceMappingURL=providers.interface.js.map