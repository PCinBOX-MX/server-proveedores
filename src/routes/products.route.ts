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

import { MiddleStaffRoute } from "../middleware/staff.middleware";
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
  MiddleAuthRoute, MiddleStaffRoute,
  upload.array("files", 5),
  newProductPcinbox,
);
router.post(
  "/editProductPcinbox",
  MiddleAuthRoute, MiddleStaffRoute,
  upload.array("files", 5),
  editProductPcinbox,
);
router.post("/removeProductPcinbox", MiddleAuthRoute, MiddleStaffRoute, removeProductPcinbox);
router.post(
  "/reactivateProductPcinbox",
  MiddleAuthRoute, MiddleStaffRoute,
  reactivateProductPcinbox,
);
// router.post("/generateCompraDico", MiddleAuthRoute, MiddleStaffRoute, generateCompraDico);

//Publicas
router.post(
  "/getProductByCategoryIdAndIdProduct",
  getProductByCategoryIdAndIdProduct,
);

export default router;
