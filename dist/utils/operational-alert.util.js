"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.notifyOperationalAlert = notifyOperationalAlert;
exports.notifyOperationalAlertFireAndForget = notifyOperationalAlertFireAndForget;
const axios_1 = __importDefault(require("axios"));
const ALERT_COOLDOWN_MS = Number(process.env.OPERATIONAL_ALERT_COOLDOWN_MS || 5 * 60 * 1000);
const recentAlerts = new Map();
function shouldSkipAlerts() {
    return process.env.OPERATIONAL_ALERTS_ENABLED === "false";
}
function resolvePasarelaAlertUrl() {
    const base = process.env.BASE_URL_PASARELA_ALERTS?.trim() ||
        process.env.BASE_URL_PASARELA?.trim() ||
        "http://localhost:8009";
    return `${base.replace(/\/$/, "")}/api/v1/internal/operational-alert`;
}
async function forwardAlertToPasarela(params) {
    const internalKey = process.env.OPERATIONAL_ALERT_INTERNAL_KEY?.trim();
    if (!internalKey) {
        console.warn("[operational-alert] OPERATIONAL_ALERT_INTERNAL_KEY no configurado; alerta no enviada por correo");
        return;
    }
    await axios_1.default.post(resolvePasarelaAlertUrl(), params, {
        headers: {
            "x-operational-alert-key": internalKey,
            "Content-Type": "application/json",
        },
        timeout: Number(process.env.OPERATIONAL_ALERT_HTTP_TIMEOUT_MS || 15000),
    });
}
async function notifyOperationalAlert(params) {
    if (shouldSkipAlerts()) {
        return;
    }
    const dedupeKey = params.dedupeKey ||
        `${params.level}:${params.context}:${params.message.slice(0, 160)}`;
    const now = Date.now();
    const lastSentAt = recentAlerts.get(dedupeKey);
    if (lastSentAt && now - lastSentAt < ALERT_COOLDOWN_MS) {
        return;
    }
    recentAlerts.set(dedupeKey, now);
    try {
        await forwardAlertToPasarela(params);
    }
    catch (error) {
        console.error("[operational-alert] No se pudo reenviar alerta a pasarela:", error instanceof Error ? error.message : error);
    }
}
function notifyOperationalAlertFireAndForget(params) {
    void notifyOperationalAlert(params);
}
//# sourceMappingURL=operational-alert.util.js.map