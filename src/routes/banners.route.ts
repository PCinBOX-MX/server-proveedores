import multer from "multer";
import { Router } from "express";
import {
  updateBanners,
  updateCategoryBanner,
} from "../controllers/banners.controller";
import { MiddleAuthRoute } from "../middleware/index.middleware";

const router = Router();
const storage = multer.memoryStorage();
const upload = multer({ storage });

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

export default router;
