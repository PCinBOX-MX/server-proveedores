"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const marca_controller_1 = require("./../controllers/marca.controller");
const index_middleware_1 = require("../middleware/index.middleware");
const router = (0, express_1.Router)();
router.post("/newMarca", index_middleware_1.MiddleAuthRoute, marca_controller_1.newMarca);
router.get("/getAllMarca", marca_controller_1.getAllMarca);
router.get("/getAllMarcaPrincipal", marca_controller_1.getAllMarca);
exports.default = router;
//# sourceMappingURL=marca.route.js.map