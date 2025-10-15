import { Router } from "express";
import {
  getAllProveedores,
  getProductsByProveedor,
  registerProveedor,
} from "./../controllers/proveedores.controller";

const router = Router();

router.get("/getAllProveedores", getAllProveedores);
router.post("/getProductsByProveedor", getProductsByProveedor);
router.post("/registerProveedor", registerProveedor);

export default router;
