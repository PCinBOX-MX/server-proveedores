"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config({ path: ".env.prod" });
const proveedores = {
    1: { id: 1, type: "db", nameDB: "dbPrincipal", nameProvider: "PCInbox" },
    2: {
        id: 2,
        type: "ftp",
        credentials: {
            user: process.env.USER_FTP,
            pass: process.env.PASSWORD_FTP,
            host: process.env.SERVER_FTP,
        },
        nameProvider: "TechSmart",
    },
};
exports.default = proveedores;
//# sourceMappingURL=providers.interface.js.map