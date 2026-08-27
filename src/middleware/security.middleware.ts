import { Express, NextFunction, Request, Response } from "express";
import {
  createPathPrefixRateLimiter,
  HttpRateLimiter,
  resolveClientIp,
} from "../utils/http-rate-limiter.util";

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

export const globalRateLimiter = new HttpRateLimiter(
  Number(process.env.RATE_LIMIT_GLOBAL_MAX || 200),
  Number(process.env.RATE_LIMIT_GLOBAL_WINDOW_MS || 60_000),
  "global",
);

export const strictRateLimiter = new HttpRateLimiter(
  Number(process.env.RATE_LIMIT_STRICT_MAX || 50),
  Number(process.env.RATE_LIMIT_STRICT_WINDOW_MS || 60_000),
  "strict",
);

export const catalogRateLimiter = new HttpRateLimiter(
  Number(process.env.RATE_LIMIT_CATALOG_MAX || 120),
  Number(process.env.RATE_LIMIT_CATALOG_WINDOW_MS || 60_000),
  "catalog",
);

export function applySecurityBaseline(app: Express): void {
  app.set("trust proxy", process.env.TRUST_PROXY === "false" ? false : 1);
  app.disable("x-powered-by");
}

export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.removeHeader("X-Powered-By");
  next();
}

export function blockMaliciousProbePaths(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const path = req.path.toLowerCase();

  if (path.includes("..")) {
    console.warn(
      `[security] Path traversal bloqueado: ${req.method} ${req.path} IP=${resolveClientIp(req)}`,
    );
    res.status(404).json({ ok: false, message: "Not found" });
    return;
  }

  if (PROBE_PATTERNS.some((pattern) => path.includes(pattern))) {
    console.warn(
      `[security] Probe bloqueado: ${req.method} ${req.path} IP=${resolveClientIp(req)}`,
    );
    res.status(404).json({ ok: false, message: "Not found" });
    return;
  }

  next();
}

export const strictApiPathRateLimiter = createPathPrefixRateLimiter(
  [
    "/api/v1/generarpedidotechsmart",
    "/api/v1/generarpedidoordentechsmart",
    "/api/v1/relacionarguiapedidotechsmart",
    "/api/v1/relacionarguiaordentechsmart",
    "/api/v1/facturarpedidotechsmart",
    "/api/v1/facturarpedidoordentechsmart",
    "/api/v1/getexistenciaproducttechsmart",
    "/api/v1/getexistenciaproductstechsmart",
  ],
  strictRateLimiter,
);

export const catalogApiPathRateLimiter = createPathPrefixRateLimiter(
  [
    "/api/v1/getproduct",
    "/api/v1/getproductreviews",
    "/api/v1/getallproduct",
    "/api/v1/getproductbycategoryidandidproduct",
    "/api/v1/getsoftwarelicenses",
    "/api/v1/searchproductinput",
  ],
  catalogRateLimiter,
);
