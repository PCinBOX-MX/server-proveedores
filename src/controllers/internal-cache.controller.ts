import { Request, Response } from "express";
import { safeEqual } from "../utils/safeEqual.util";
import { invalidateCatalogCache } from "../services/catalog-cache.service";
import { warmFtpCatalogCache } from "../services/ftp-catalog-cache.service";

function isAuthorized(req: Request): boolean {
  const expected = process.env.INTERNAL_CACHE_INVALIDATE_KEY?.trim();
  if (!expected) return false;
  const header = String(req.headers["x-internal-cache-key"] ?? "").trim();
  return Boolean(header) && safeEqual(header, expected);
}

/** POST /api/v1/internal/invalidate-catalog-cache */
export const invalidateCatalogCacheInternal = async (
  req: Request,
  res: Response,
) => {
  if (!isAuthorized(req)) {
    return res.status(401).json({ ok: false, message: "No autorizado" });
  }

  const productIdRaw = req.body?.productId ?? req.query.productId;
  const productId = Number(productIdRaw);
  await invalidateCatalogCache(
    Number.isFinite(productId) && productId > 0
      ? { productId }
      : undefined,
  );

  return res.status(200).json({
    ok: true,
    message: "Caché de catálogo invalidado",
    productId:
      Number.isFinite(productId) && productId > 0 ? productId : null,
  });
};

/**
 * POST /api/v1/internal/refresh-ftp-catalog
 * Fuerza descarga FTP → Redis (TechSmart/DicoTech).
 * Body opcional: { providerId: 2 | 3 }
 */
export const refreshFtpCatalogInternal = async (
  req: Request,
  res: Response,
) => {
  if (!isAuthorized(req)) {
    return res.status(401).json({ ok: false, message: "No autorizado" });
  }

  const providerIdRaw = req.body?.providerId ?? req.query.providerId;
  const providerId = Number(providerIdRaw);
  const scoped =
    providerId === 2 || providerId === 3 ? (providerId as 2 | 3) : undefined;

  try {
    const result = await warmFtpCatalogCache(scoped);
    return res.status(200).json({
      ok: true,
      message: "Caché FTP refresocada en Redis",
      providerId: scoped ?? "all",
      result,
    });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "No se pudo refrescar catálogo FTP",
      error: error?.message ?? String(error),
    });
  }
};
