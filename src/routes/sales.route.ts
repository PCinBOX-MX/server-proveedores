import { Router } from "express";
import { getAllSales } from "./../controllers/sales.controller";

const router = Router();

router.get("/getAllSales", getAllSales);

export default router;
