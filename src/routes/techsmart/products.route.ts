import { Router } from "express";
import { MiddleAuthRoute } from "../../middleware/index.middleware";
import {
  getExistenciaProductTechSmart,
  getExistenciaProductsTechSmart,
  testTechSmartLogin,
} from "../../controllers/techsmart/products.controller";

import { MiddleStaffRoute } from "../../middleware/staff.middleware";
const router = Router();

router.get("/testTechSmartLogin", MiddleAuthRoute, MiddleStaffRoute, testTechSmartLogin);
router.post(
  "/getExistenciaProductTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  getExistenciaProductTechSmart,
);
router.post(
  "/getExistenciaProductsTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  getExistenciaProductsTechSmart,
);

export default router;
