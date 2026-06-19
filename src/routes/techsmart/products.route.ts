import { Router } from "express";
import { MiddleAuthRoute } from "../../middleware/index.middleware";
import {
  getExistenciaProductTechSmart,
  getExistenciaProductsTechSmart,
  testTechSmartLogin,
} from "../../controllers/techsmart/products.controller";

const router = Router();

router.get("/testTechSmartLogin", MiddleAuthRoute, testTechSmartLogin);
router.post(
  "/getExistenciaProductTechSmart",
  MiddleAuthRoute,
  getExistenciaProductTechSmart,
);
router.post(
  "/getExistenciaProductsTechSmart",
  MiddleAuthRoute,
  getExistenciaProductsTechSmart,
);

export default router;
