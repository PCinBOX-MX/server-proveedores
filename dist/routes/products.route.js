"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const products_controller_1 = require("./../controllers/products.controller");
const multer_1 = __importDefault(require("multer"));
const index_middleware_1 = require("../middleware/index.middleware");
const storage = multer_1.default.memoryStorage();
const upload = (0, multer_1.default)({ storage });
const router = (0, express_1.Router)();
router.get("/getProduct/:idProduct", products_controller_1.getProduct);
router.get("/getProductReviews/:idProduct", products_controller_1.getProductReviews);
router.get("/getAllProduct", products_controller_1.getAllProduct);
router.get("/searchProductInput", products_controller_1.searchProductInput);
router.get("/getProductGoogleSearchConsole/:identifier", products_controller_1.getProductGoogleSearchConsole);
router.get("/getAllProductsForSitemap", products_controller_1.getAllProductsForSitemap);
router.get("/getSoftwareLicenses", products_controller_1.getSoftwareLicenses);
router.get("/getSoftwareLicenseFilters", products_controller_1.getSoftwareLicenseFilters);
//Privadas
router.post("/newProductPcinbox", index_middleware_1.MiddleAuthRoute, upload.array("files", 5), products_controller_1.newProductPcinbox);
router.post("/editProductPcinbox", index_middleware_1.MiddleAuthRoute, upload.array("files", 5), products_controller_1.editProductPcinbox);
router.post("/removeProductPcinbox", index_middleware_1.MiddleAuthRoute, products_controller_1.removeProductPcinbox);
router.post("/reactivateProductPcinbox", index_middleware_1.MiddleAuthRoute, products_controller_1.reactivateProductPcinbox);
// router.post("/generateCompraDico", MiddleAuthRoute, generateCompraDico);
//Publicas
router.post("/getProductByCategoryIdAndIdProduct", products_controller_1.getProductByCategoryIdAndIdProduct);
exports.default = router;
//# sourceMappingURL=products.route.js.map