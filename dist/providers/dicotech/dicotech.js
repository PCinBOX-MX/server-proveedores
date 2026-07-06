"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("../../config/loadEnv");
function resolveDicotechProxy() {
    const proxyUrl = process.env.DICOTECH_HTTPS_PROXY ||
        process.env.QUOTAGUARDSTATIC_URL ||
        process.env.FIXIE_URL;
    if (!proxyUrl) {
        return undefined;
    }
    try {
        const url = new URL(proxyUrl);
        const port = url.port !== ""
            ? Number(url.port)
            : url.protocol === "https:"
                ? 443
                : 1080;
        const config = {
            host: url.hostname,
            port,
        };
        if (url.username) {
            config.auth = {
                username: decodeURIComponent(url.username),
                password: decodeURIComponent(url.password),
            };
        }
        return config;
    }
    catch {
        console.warn("[dicotech] Proxy inválido en DICOTECH_HTTPS_PROXY");
        return undefined;
    }
}
const dicotechProxy = resolveDicotechProxy();
/**
 * API Dicotech/Zegucom — DESHABILITADA TEMPORALMENTE.
 * Descomentar el bloque inferior para reactivar el cliente HTTP.
 */
/*
const clientDico = axios.create({
  baseURL: process.env?.BASE_URL_API_DICOTECH || "",
  headers: {
    "Content-Type": "application/json",
  },
  ...(dicotechProxy !== undefined ? { proxy: dicotechProxy } : {}),
  timeout: Number(process.env.DICOTECH_HTTP_TIMEOUT_MS || 30_000),
});

clientDico.interceptors.request.use(
  (config) => {
    if (config.data) {
      config.data = {
        headers: {
          auth: {
            user_key: Number(process.env.CLAVE_DICOTECH),
            password: process.env.PASSWORD_DICOTECH || "",
          },
        },
        request: config.data,
      };
    }
    return config;
  },
  (error) => Promise.reject(error),
);

export default clientDico;
*/
exports.default = null;
//# sourceMappingURL=dicotech.js.map