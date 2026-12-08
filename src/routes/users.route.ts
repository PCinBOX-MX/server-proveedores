import { Router } from "express";
import { createCashierUser, deactivateUser, getListUsers } from "../controllers/users.controllers";
import { MiddleAuthRoute } from "../middleware/index.middleware";

const router = Router();

router.get("/listUsers", MiddleAuthRoute, getListUsers);
router.post("/deactivateUser/:idUser", MiddleAuthRoute, deactivateUser);

router.post("/createCashier", MiddleAuthRoute, createCashierUser);

export default router;
