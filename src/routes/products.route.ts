import { Router } from "express";
import {
  getAllProduct,
  newProduct,
  getProduct,
} from "./../controllers/products.controller";

const router = Router();

router.get("/getProduct", getProduct);
router.get("/getAllProduct", getAllProduct);
router.post("/newProduct", newProduct);

export default router;
