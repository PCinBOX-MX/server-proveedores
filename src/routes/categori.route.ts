import { Router } from "express";
import { getAllCategori, newCategori } from "./../controllers/categori.controller";

import { MiddleAuthRoute } from "../middleware/index.middleware";

const router = Router();

router.post("/newCategori", MiddleAuthRoute, newCategori);
router.get("/getAllCategori", getAllCategori);
router.get("/getAllCategoriPrincipal", getAllCategori);

export default router;
