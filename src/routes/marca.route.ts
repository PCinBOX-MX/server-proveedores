import { Router } from "express";
import {
  getAllMarcaPrincipal,
  newMarca,
} from "./../controllers/marca.controller";

const router = Router();

router.post("/newMarca", newMarca);
router.get("/getAllMarcaPrincipal", getAllMarcaPrincipal);

export default router;
