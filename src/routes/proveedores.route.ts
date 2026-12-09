import { Router } from "express";
import {
  getAllProveedores,
  getProductsByProveedor,
  lookupProductsByUpc,
  registerProveedor,
} from "./../controllers/proveedores.controller";

import { MiddleAuthRoute } from "../middleware/index.middleware";

import { MiddleStaffRoute } from "../middleware/staff.middleware";
const router = Router();

//Privadas
router.get("/getAllProveedores", MiddleAuthRoute, MiddleStaffRoute, getAllProveedores);
router.post("/getProductsByProveedor", MiddleAuthRoute, MiddleStaffRoute, getProductsByProveedor);
router.post("/lookupProductsByUpc", MiddleAuthRoute, MiddleStaffRoute, lookupProductsByUpc);
router.post("/registerProveedor", MiddleAuthRoute, MiddleStaffRoute, registerProveedor);

export default router;
