import { Router } from "express";
import {
  getAllCategoriPrincipal,
  newCategori,
} from "./../controllers/categori.controller";

const router = Router();

router.post("/newCategori", newCategori);
router.get("/getAllCategoriPrincipal", getAllCategoriPrincipal);

export default router;
