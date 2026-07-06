"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const index_middleware_1 = require("../../middleware/index.middleware");
const products_controller_1 = require("../../controllers/techsmart/products.controller");
const router = (0, express_1.Router)();
router.get("/testTechSmartLogin", index_middleware_1.MiddleAuthRoute, products_controller_1.testTechSmartLogin);
router.post("/getExistenciaProductTechSmart", index_middleware_1.MiddleAuthRoute, products_controller_1.getExistenciaProductTechSmart);
router.post("/getExistenciaProductsTechSmart", index_middleware_1.MiddleAuthRoute, products_controller_1.getExistenciaProductsTechSmart);
exports.default = router;
//# sourceMappingURL=products.route.js.map