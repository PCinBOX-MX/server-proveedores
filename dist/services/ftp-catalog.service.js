"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchTechSmartFtpCatalog = fetchTechSmartFtpCatalog;
exports.fetchDicotechFtpCatalog = fetchDicotechFtpCatalog;
const ftp_1 = __importDefault(require("ftp"));
const xml2js_1 = require("xml2js");
/** Tope para evitar OOM al bajar catálogos XML (antes crecía sin límite). */
const MAX_FTP_BYTES = 200 * 1024 * 1024; // 200 MB
function downloadFtpFile(config) {
    const maxBytes = config.maxBytes ?? MAX_FTP_BYTES;
    return new Promise((resolve, reject) => {
        const client = new ftp_1.default();
        client.on("ready", () => {
            client.get(config.remotePath, (err, stream) => {
                if (err) {
                    client.end();
                    return reject(err);
                }
                const chunks = [];
                let total = 0;
                let rejected = false;
                const fail = (error) => {
                    if (rejected)
                        return;
                    rejected = true;
                    try {
                        stream.destroy?.();
                    }
                    catch {
                        /* ignore */
                    }
                    client.end();
                    reject(error);
                };
                stream.on("data", (chunk) => {
                    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                    total += buf.length;
                    if (total > maxBytes) {
                        fail(new Error(`Archivo FTP ${config.remotePath} supera el límite de ${maxBytes} bytes`));
                        return;
                    }
                    chunks.push(buf);
                });
                stream.on("end", () => {
                    if (rejected)
                        return;
                    client.end();
                    resolve(Buffer.concat(chunks).toString("utf8"));
                });
                stream.on("error", (streamErr) => {
                    fail(streamErr);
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