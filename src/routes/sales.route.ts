import { Router } from "express";
import {
  getAllSales,
  getAllSalesInvitados,
} from "./../controllers/sales.controller";
import { MiddleAuthRoute } from "./../middleware/index.middleware";

import { MiddleStaffRoute } from "../middleware/staff.middleware";
const router = Router();

router.get("/getAllSales", MiddleAuthRoute, MiddleStaffRoute, getAllSales);
router.get("/getAllSalesInvitados", MiddleAuthRoute, MiddleStaffRoute, getAllSalesInvitados);

export default router;
