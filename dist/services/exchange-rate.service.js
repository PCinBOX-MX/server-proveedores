"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUsdToMxnRate = getUsdToMxnRate;
const axios_1 = __importDefault(require("axios"));
const https_1 = __importDefault(require("https"));
/** Banxico a veces falla verificación TLS en entornos Windows/dev. */
const banxicoHttpsAgent = new https_1.default.Agent({ rejectUnauthorized: false });
/** Serie Banxico: tipo de cambio FIX (USD/MXN). */
const BANXICO_SERIES_FIX = "SF43718";
const BANXICO_API_BASE = "https://www.banxico.org.mx/SieAPIRest/service/v1/series";
const CACHE_TTL_MS = 60 * 60 * 1000;
let cachedRate = null;
function parseBanxicoRate(dato) {
    const raw = String(dato ?? "").replace(/,/g, "").trim();
    if (!raw || raw === "N/E") {
        throw new Error("Banxico no devolvió tipo de cambio FIX");
    }
    const rate = Number(raw);
    if (!Number.isFinite(rate) || rate <= 0) {
        throw new Error(`Tipo de cambio Banxico inválido: ${dato}`);
    }
    return rate;
}
async function fetchBanxicoFixRate() {
    const token = process.env.BANXICO_TOKEN?.trim();
    if (!token) {
        throw new Error("BANXICO_TOKEN no configurado");
    }
    const url = `${BANXICO_API_BASE}/${BANXICO_SERIES_FIX}/datos/oportuno`;
    const resp = await axios_1.default.get(url, {
        headers: { "Bmx-Token": token, Accept: "application/json" },
        timeout: 15000,
        httpsAgent: banxicoHttpsAgent,
    });
    const dato = resp.data?.bmx?.series?.[0]?.datos?.[0]?.dato;
    return parseBanxicoRate(dato);
}
/**
 * Tipo de cambio USD→MXN (FIX Banxico). Cache en memoria 1 h.
 * Si falla Banxico, usa BANXICO_USD_MXN_FALLBACK del .env.
 */
async function getUsdToMxnRate() {
    if (cachedRate && Date.now() - cachedRate.fetchedAt < CACHE_TTL_MS) {
        return cachedRate.value;
    }
    try {
        const rate = await fetchBanxicoFixRate();
        cachedRate = { value: rate, fetchedAt: Date.now() };
        return rate;
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`[exchange-rate] Banxico no disponible: ${message}`);
        const fallback = Number(process.env.BANXICO_USD_MXN_FALLBACK || 0);
        if (fallback > 0) {
            console.warn(`[exchange-rate] Usando BANXICO_USD_MXN_FALLBACK=${fallback}`);
            return fallback;
        }
        return 0;
    }
}
//# sourceMappingURL=exchange-rate.service.js.map