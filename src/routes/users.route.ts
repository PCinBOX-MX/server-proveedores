import { Router } from "express";
import { deactivateUser, getListUsers } from "../controllers/users.controllers";
import { MiddleAuthRoute } from "../middleware/index.middleware";

const router = Router();

router.get("/listUsers", MiddleAuthRoute, getListUsers);
router.post("/deactivateUser/:idUser", MiddleAuthRoute, deactivateUser);

export default router;
