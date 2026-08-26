import { Router } from "express";
import {
  getAllProveedores,
  getProductsByProveedor,
  lookupProductsByUpc,
  registerProveedor,
} from "./../controllers/proveedores.controller";

import { MiddleAuthRoute } from "../middleware/index.middleware";

const router = Router();

//Privadas
router.get("/getAllProveedores", MiddleAuthRoute, getAllProveedores);
router.post("/getProductsByProveedor", MiddleAuthRoute, getProductsByProveedor);
router.post("/lookupProductsByUpc", MiddleAuthRoute, lookupProductsByUpc);
router.post("/registerProveedor", MiddleAuthRoute, registerProveedor);

export default router;
