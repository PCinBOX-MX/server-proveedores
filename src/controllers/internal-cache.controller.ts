import { Request, Response } from "express";
import { invalidateCatalogCache } from "../services/catalog-cache.service";

function isAuthorized(req: Request): boolean {
  const expected = process.env.INTERNAL_CACHE_INVALIDATE_KEY?.trim();
  if (!expected) return false;
  const header = String(req.headers["x-internal-cache-key"] ?? "").trim();
  return Boolean(header) && header === expected;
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
