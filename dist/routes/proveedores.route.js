"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const proveedores_controller_1 = require("./../controllers/proveedores.controller");
const index_middleware_1 = require("../middleware/index.middleware");
const router = (0, express_1.Router)();
//Privadas
router.get("/getAllProveedores", index_middleware_1.MiddleAuthRoute, proveedores_controller_1.getAllProveedores);
router.post("/getProductsByProveedor", index_middleware_1.MiddleAuthRoute, proveedores_controller_1.getProductsByProveedor);
router.post("/lookupProductsByUpc", index_middleware_1.MiddleAuthRoute, proveedores_controller_1.lookupProductsByUpc);
router.post("/registerProveedor", index_middleware_1.MiddleAuthRoute, proveedores_controller_1.registerProveedor);
exports.default = router;
//# sourceMappingURL=proveedores.route.js.map