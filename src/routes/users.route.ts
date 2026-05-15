import { Router } from "express";
import { getListUsers } from "../controllers/users.controllers";

const router = Router();

router.get("/listUsers", getListUsers);

export default router;
