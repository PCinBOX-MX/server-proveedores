import { Router } from "express";
import { newCategori } from "./../controllers/categori.controller";

const router = Router();

router.post("/newCategori", newCategori);

export default router;
