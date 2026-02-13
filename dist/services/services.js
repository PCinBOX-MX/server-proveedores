"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.readXml = readXml;
const puppeteer_extra_1 = __importDefault(require("puppeteer-extra"));
const puppeteer_extra_plugin_stealth_1 = __importDefault(require("puppeteer-extra-plugin-stealth"));
const axios_1 = __importDefault(require("axios"));
const xml2js_1 = require("xml2js");
puppeteer_extra_1.default.use((0, puppeteer_extra_plugin_stealth_1.default)());
async function readXml(url) {
    // Descargar el XML
    const response = await axios_1.default.get(url, {
        responseType: "text", // texto plano para XML
    });
    // Parsear el XML a objeto JS
    const data = await (0, xml2js_1.parseStringPromise)(response.data, {
        explicitArray: false, // evita que todos los nodos se vuelvan arrays
        mergeAttrs: true, // convierte atributos en propiedades del objeto
    });
    return data;
}
//# sourceMappingURL=services.js.map