import { Router } from "express";
import {
  getAllMarcaPrincipal,
  newMarca,
} from "./../controllers/marca.controller";

import { MiddleAuthRoute } from "../middleware/index.middleware";

const router = Router();
//Privadas
router.post("/newMarca", MiddleAuthRoute, newMarca);

//Publicas
router.get("/getAllMarcaPrincipal", getAllMarcaPrincipal);

export default router;
