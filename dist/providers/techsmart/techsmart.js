"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("../../config/loadEnv");
const ftp_1 = __importDefault(require("ftp"));
const clientFTP = new ftp_1.default();
clientFTP.connect({
    host: process.env.SERVER_FTP,
    user: process.env.USER_FTP,
    password: process.env.PASSWORD_FTP,
});
clientFTP.on("error", (error) => {
    console.log("Error en la conexion al FTP");
    console.log(error);
});
exports.default = clientFTP;
//# sourceMappingURL=techsmart.js.map