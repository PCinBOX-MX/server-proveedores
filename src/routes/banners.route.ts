import multer from "multer";
import { Router } from "express";
import {
  getBannersVersions,
  updateArmaTuPcBanner,
  updateBanners,
  updateCategoryBanner,
  updatePcLevelBanner,
} from "../controllers/banners.controller";
import { MiddleAuthRoute } from "../middleware/index.middleware";

const router = Router();
const storage = multer.memoryStorage();
const upload = multer({ storage });

router.get("/banners/versions", getBannersVersions);

router.post(
  "/updateBanners",
  MiddleAuthRoute,
  upload.array("files", 5),
  updateBanners,
);

router.post(
  "/updateCategoryBanner",
  MiddleAuthRoute,
  upload.single("file"),
  updateCategoryBanner,
);

router.post(
  "/updatePcLevelBanner",
  MiddleAuthRoute,
  upload.single("file"),
  updatePcLevelBanner,
);

router.post(
  "/updateArmaTuPcBanner",
  MiddleAuthRoute,
  upload.single("file"),
  updateArmaTuPcBanner,
);

export default router;
