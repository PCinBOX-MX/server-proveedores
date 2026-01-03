import { Router } from "express";
import {
  getAllCategoriPrincipal,
  newCategori,
} from "./../controllers/categori.controller";

import { MiddleAuthRoute } from "../middleware/index.middleware";

const router = Router();

//Privadas
router.post("/newCategori", MiddleAuthRoute, newCategori);
router.get(
  "/getAllCategoriPrincipal",
  MiddleAuthRoute,
  getAllCategoriPrincipal
);

export default router;
