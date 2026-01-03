import { Router } from "express";
import {
  getAllSales,
  getAllSalesInvitados,
} from "./../controllers/sales.controller";
import { MiddleAuthRoute } from "./../middleware/index.middleware";

const router = Router();

router.get("/getAllSales", MiddleAuthRoute, getAllSales);
router.get("/getAllSalesInvitados", MiddleAuthRoute, getAllSalesInvitados);

export default router;
