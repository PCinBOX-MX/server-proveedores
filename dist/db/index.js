"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const promise_1 = __importDefault(require("mysql2/promise"));
const dotenv_1 = __importDefault(require("dotenv"));
// const envFile = `.env.${process.env.NODE_ENV || "local"}`;
dotenv_1.default.config({ path: ".env.prod" });
const connectionDbInventario = async () => {
    try {
        const pool = promise_1.default.createPool(process.env.DATABASE_INVENTARIO_URL || "");
        const connection = await pool.getConnection();
        connection.release();
    }
    catch (err) {
        throw err;
    }
};
connectionDbInventario();
const connectionDbPrincial = async () => {
    try {
        const pool = promise_1.default.createPool(process.env.DATABASE_PRINCIPAL_URL || "");
        const connection = await pool.getConnection();
        connection.release();
    }
    catch (err) {
        throw err;
    }
};
connectionDbPrincial();
//# sourceMappingURL=index.js.map