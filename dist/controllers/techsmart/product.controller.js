"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProducts = void 0;
const ftp_1 = __importDefault(require("ftp"));
const xml2js_1 = require("xml2js");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config({ path: ".env.prod" });
const getProducts = async (req, res) => {
    const clientFTP = new ftp_1.default();
    try {
        const data = await new Promise((resolve, reject) => {
            clientFTP.on("ready", () => {
                clientFTP.get("ExistenciasXML.xml", (err, stream) => {
                    if (err)
                        return reject(err);
                    let contenido = "";
                    stream.on("data", (chunk) => (contenido += chunk.toString()));
                    stream.on("end", async () => {
                        try {
                            const result = await (0, xml2js_1.parseStringPromise)(contenido, {
                                explicitArray: false,
                            });
                            let items = result.articulos.item;
                            if (!Array.isArray(items))
                                items = [items];
                            resolve(items);
                        }
                        catch (err) {
                            reject(err);
                        }
                        finally {
                            clientFTP.end();
                        }
                    });
                    stream.on("error", (err) => {
                        clientFTP.end();
                        reject(err);
                    });
                });
            });
            clientFTP.on("error", reject);
            clientFTP.connect({
                host: process.env.SERVER_FTP,
                user: process.env.USER_FTP,
                password: process.env.PASSWORD_FTP,
            });
        });
        return res.status(200).json({
            ok: true,
            message: "Data Techsmart",
            data: {
                data: data,
            },
        });
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.getProducts = getProducts;
//# sourceMappingURL=product.controller.js.map