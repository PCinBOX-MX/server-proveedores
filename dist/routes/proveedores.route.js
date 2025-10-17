"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const proveedores_controller_1 = require("./../controllers/proveedores.controller");
const router = (0, express_1.Router)();
router.get("/getAllProveedores", proveedores_controller_1.getAllProveedores);
router.post("/getProductsByProveedor", proveedores_controller_1.getProductsByProveedor);
router.post("/registerProveedor", proveedores_controller_1.registerProveedor);
exports.default = router;
//# sourceMappingURL=proveedores.route.js.map