import { Router } from "express";
import {
  getAllProduct,
  getProduct,
  //newProduct,
} from "./../controllers/products.controller";

import multer from "multer";

const storage = multer.memoryStorage();
const upload = multer({ storage });

const router = Router();
router.get("/getProduct/:idProduct", getProduct);

router.get("/getAllProduct", getAllProduct);
// router.post("/newProduct", upload.array("files", 5), newProduct);

export default router;
