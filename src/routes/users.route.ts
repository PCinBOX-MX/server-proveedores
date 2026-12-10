import { Router } from "express";
import { createCashierUser, deactivateUser, getListUsers, resetCashierPassword, updateCashierUser } from "../controllers/users.controllers";
import { MiddleAuthRoute } from "../middleware/index.middleware";
import { MiddleStaffRoute } from "../middleware/staff.middleware";

const router = Router();

router.get("/listUsers", MiddleAuthRoute, MiddleStaffRoute, getListUsers);
router.post(
  "/deactivateUser/:idUser",
  MiddleAuthRoute,
  MiddleStaffRoute,
  deactivateUser,
);

router.post("/resetCashierPassword/:idUser", MiddleAuthRoute, resetCashierPassword);
router.post("/updateCashier/:idUser", MiddleAuthRoute, updateCashierUser);
router.post("/createUser", MiddleAuthRoute, createCashierUser);
// Alias anterior (rol por defecto: cashier).
router.post("/createCashier", MiddleAuthRoute, createCashierUser);

export default router;
