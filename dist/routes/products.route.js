"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const products_controller_1 = require("./../controllers/products.controller");
const router = (0, express_1.Router)();
router.get("/getAllProduct", products_controller_1.getAllProduct);
router.post("/newProduct", products_controller_1.newProduct);
exports.default = router;
//# sourceMappingURL=products.route.js.map