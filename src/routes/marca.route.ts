import { Router } from "express";
import { getAllMarca, newMarca } from "./../controllers/marca.controller";

import { MiddleAuthRoute } from "../middleware/index.middleware";

import { MiddleStaffRoute } from "../middleware/staff.middleware";
const router = Router();

router.post("/newMarca", MiddleAuthRoute, MiddleStaffRoute, newMarca);
router.get("/getAllMarca", getAllMarca);
router.get("/getAllMarcaPrincipal", getAllMarca);

export default router;
