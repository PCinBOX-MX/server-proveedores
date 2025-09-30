import { Router } from "express";
import { newMarca } from "./../controllers/marca.controller";

const router = Router();

router.post("/newMarca", newMarca);

export default router;
