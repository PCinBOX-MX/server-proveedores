import { Router } from "express";
import {
  editProductPcinbox,
  getAllProduct,
  getProduct,
  newProductPcinbox,
} from "./../controllers/products.controller";

import multer from "multer";

const storage = multer.memoryStorage();
const upload = multer({ storage });

const router = Router();
router.get("/getProduct/:idProduct", getProduct);
router.get("/getAllProduct", getAllProduct);
router.post("/newProductPcinbox", upload.array("files", 5), newProductPcinbox);
router.post("/editProductPcinbox", editProductPcinbox);

export default router;
