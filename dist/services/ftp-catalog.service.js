"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchTechSmartFtpCatalog = fetchTechSmartFtpCatalog;
exports.fetchDicotechFtpCatalog = fetchDicotechFtpCatalog;
const ftp_1 = __importDefault(require("ftp"));
const xml2js_1 = require("xml2js");
function downloadFtpFile(config) {
    return new Promise((resolve, reject) => {
        const client = new ftp_1.default();
        client.on("ready", () => {
            client.get(config.remotePath, (err, stream) => {
                if (err) {
                    client.end();
                    return reject(err);
                }
                let contenido = "";
                stream.on("data", (chunk) => {
                    contenido += chunk.toString();
                });
                stream.on("end", () => {
                    client.end();
                    resolve(contenido);
                });
                stream.on("error", (streamErr) => {
                    client.end();
                    reject(streamErr);
                });
            });
        });
        client.on("error", reject);
        client.connect({
            host: config.host,
            user: config.user,
            password: config.password,
            secure: config.secure ?? false,
            secureOptions: { rejectUnauthorized: false },
            pasvTimeout: 10000,
            keepalive: 10000,
        });
    });
}
async function fetchTechSmartFtpCatalog() {
    const contenido = await downloadFtpFile({
        host: process.env.SERVER_FTP || "",
        user: process.env.USER_FTP || "",
        password: process.env.PASSWORD_FTP || "",
        remotePath: "ExistenciasXML.xml",
    });
    const result = await (0, xml2js_1.parseStringPromise)(contenido, { explicitArray: false });
    let items = result?.articulos?.item ?? [];
    if (!Array.isArray(items)) {
        items = [items];
    }
    return items.filter((item) => item !== null && typeof item === "object");
}
async function fetchDicotechFtpCatalog() {
    const contenido = await downloadFtpFile({
        host: process.env.SERVER_FTP_DICOTECH || "ftp.zegucom.com.mx",
        user: process.env.USER_FTP_DICOTECH || "",
        password: process.env.PASSWORD_FTP_DICOTECH || "",
        remotePath: "productos.xml",
    });
    const result = await (0, xml2js_1.parseStringPromise)(contenido, { explicitArray: false });
    let products = result?.ProductosEdson2013?.Producto ?? [];
    if (!Array.isArray(products)) {
        products = [products];
    }
    return products.filter((item) => item !== null && typeof item === "object");
}
//# sourceMappingURL=ftp-catalog.service.js.map