import { Router } from "express";
import { invalidateCatalogCacheInternal } from "../controllers/internal-cache.controller";

const router = Router();

router.post(
  "/internal/invalidate-catalog-cache",
  invalidateCatalogCacheInternal,
);

export default router;
