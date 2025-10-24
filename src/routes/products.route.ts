import { Router } from "express";
import {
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

export default router;
