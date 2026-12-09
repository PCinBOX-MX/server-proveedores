import { Router } from "express";
import { getAllCategori, newCategori } from "./../controllers/categori.controller";

import { MiddleAuthRoute } from "../middleware/index.middleware";

import { MiddleStaffRoute } from "../middleware/staff.middleware";
const router = Router();

router.post("/newCategori", MiddleAuthRoute, MiddleStaffRoute, newCategori);
router.get("/getAllCategori", getAllCategori);
router.get("/getAllCategoriPrincipal", getAllCategori);

export default router;
