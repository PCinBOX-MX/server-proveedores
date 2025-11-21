import { Router } from "express";
import { getProducts } from "../../controllers/techsmart/product.controller";

const router = Router();

router.get("/techsmart/getProducts", getProducts);

export default router;
