import { Router } from "express";
import {
  editProductPcinbox,
  // generateCompraDico,
  getAllProduct,
  getAllProductsForSitemap,
  getProduct,
  getProductReviews,
  getProductByCategoryIdAndIdProduct,
  getProductGoogleSearchConsole,
  getSoftwareLicenseFilters,
  getSoftwareLicenses,
  newProductPcinbox,
  reactivateProductPcinbox,
  removeProductPcinbox,
  searchProductInput,
} from "./../controllers/products.controller";

import multer from "multer";
import { MiddleAuthRoute } from "../middleware/index.middleware";

const storage = multer.memoryStorage();
const upload = multer({ storage });

const router = Router();
router.get("/getProduct/:idProduct", getProduct);
router.get("/getProductReviews/:idProduct", getProductReviews);
router.get("/getAllProduct", getAllProduct);
router.get("/searchProductInput", searchProductInput);
router.get(
  "/getProductGoogleSearchConsole/:identifier",
  getProductGoogleSearchConsole,
);
router.get("/getAllProductsForSitemap", getAllProductsForSitemap);
router.get("/getSoftwareLicenses", getSoftwareLicenses);
router.get("/getSoftwareLicenseFilters", getSoftwareLicenseFilters);

//Privadas
router.post(
  "/newProductPcinbox",
  MiddleAuthRoute,
  upload.array("files", 5),
  newProductPcinbox,
);
router.post(
  "/editProductPcinbox",
  MiddleAuthRoute,
  upload.array("files", 5),
  editProductPcinbox,
);
router.post("/removeProductPcinbox", MiddleAuthRoute, removeProductPcinbox);
router.post(
  "/reactivateProductPcinbox",
  MiddleAuthRoute,
  reactivateProductPcinbox,
);
// router.post("/generateCompraDico", MiddleAuthRoute, generateCompraDico);

//Publicas
router.post(
  "/getProductByCategoryIdAndIdProduct",
  getProductByCategoryIdAndIdProduct,
);

export default router;
