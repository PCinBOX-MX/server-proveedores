import { Router } from "express";
import {
  getAllProduct,
  newProduct,
} from "./../controllers/products.controller";

const router = Router();

router.get("/getAllProduct", getAllProduct);
router.post("/newProduct", newProduct);

export default router;
