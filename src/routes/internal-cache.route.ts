import { Router } from "express";
import {
  invalidateCatalogCacheInternal,
  refreshFtpCatalogInternal,
} from "../controllers/internal-cache.controller";

const router = Router();

router.post(
  "/internal/invalidate-catalog-cache",
  invalidateCatalogCacheInternal,
);

router.post("/internal/refresh-ftp-catalog", refreshFtpCatalogInternal);

export default router;
