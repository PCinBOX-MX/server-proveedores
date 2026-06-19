import { Router } from "express";
import { getBranchesByProvider } from "../controllers/branches.controller";

const router = Router();

router.get("/getBranchesByProvider/:providerId", getBranchesByProvider);

export default router;
