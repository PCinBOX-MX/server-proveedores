"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.catalogApiPathRateLimiter = exports.strictApiPathRateLimiter = exports.catalogRateLimiter = exports.strictRateLimiter = exports.globalRateLimiter = void 0;
exports.applySecurityBaseline = applySecurityBaseline;
exports.securityHeadersMiddleware = securityHeadersMiddleware;
exports.blockMaliciousProbePaths = blockMaliciousProbePaths;
const http_rate_limiter_util_1 = require("../utils/http-rate-limiter.util");
const PROBE_PATTERNS = [
    "/.env",
    "/.git",
    "/wp-admin",
    "/wp-login",
    "/phpmyadmin",
    "/xmlrpc.php",
    "/vendor/phpunit",
    "/actuator",
    "/.aws",
    "/cgi-bin",
    "/shell",
];
exports.globalRateLimiter = new http_rate_limiter_util_1.HttpRateLimiter(Number(process.env.RATE_LIMIT_GLOBAL_MAX || 200), Number(process.env.RATE_LIMIT_GLOBAL_WINDOW_MS || 60_000), "global");
exports.strictRateLimiter = new http_rate_limiter_util_1.HttpRateLimiter(Number(process.env.RATE_LIMIT_STRICT_MAX || 50), Number(process.env.RATE_LIMIT_STRICT_WINDOW_MS || 60_000), "strict");
exports.catalogRateLimiter = new http_rate_limiter_util_1.HttpRateLimiter(Number(process.env.RATE_LIMIT_CATALOG_MAX || 120), Number(process.env.RATE_LIMIT_CATALOG_WINDOW_MS || 60_000), "catalog");
function applySecurityBaseline(app) {
    app.set("trust proxy", process.env.TRUST_PROXY === "false" ? false : 1);
    app.disable("x-powered-by");
}
function securityHeadersMiddleware(_req, res, next) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-DNS-Prefetch-Control", "off");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.removeHeader("X-Powered-By");
    next();
}
function blockMaliciousProbePaths(req, res, next) {
    const path = req.path.toLowerCase();
    if (path.includes("..")) {
        console.warn(`[security] Path traversal bloqueado: ${req.method} ${req.path} IP=${(0, http_rate_limiter_util_1.resolveClientIp)(req)}`);
        res.status(404).json({ ok: false, message: "Not found" });
        return;
    }
    if (PROBE_PATTERNS.some((pattern) => path.includes(pattern))) {
        console.warn(`[security] Probe bloqueado: ${req.method} ${req.path} IP=${(0, http_rate_limiter_util_1.resolveClientIp)(req)}`);
        res.status(404).json({ ok: false, message: "Not found" });
        return;
    }
    next();
}
exports.strictApiPathRateLimiter = (0, http_rate_limiter_util_1.createPathPrefixRateLimiter)([
    "/api/v1/generarpedidotechsmart",
    "/api/v1/generarpedidoordentechsmart",
    "/api/v1/relacionarguiapedidotechsmart",
    "/api/v1/relacionarguiaordentechsmart",
    "/api/v1/facturarpedidotechsmart",
    "/api/v1/facturarpedidoordentechsmart",
    "/api/v1/getexistenciaproducttechsmart",
    "/api/v1/getexistenciaproductstechsmart",
], exports.strictRateLimiter);
exports.catalogApiPathRateLimiter = (0, http_rate_limiter_util_1.createPathPrefixRateLimiter)([
    "/api/v1/getproduct",
    "/api/v1/getproductreviews",
    "/api/v1/getallproduct",
    "/api/v1/getproductbycategoryidandidproduct",
    "/api/v1/getsoftwarelicenses",
    "/api/v1/searchproductinput",
], exports.catalogRateLimiter);
//# sourceMappingURL=security.middleware.js.map