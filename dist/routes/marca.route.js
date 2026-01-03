"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const marca_controller_1 = require("./../controllers/marca.controller");
const index_middleware_1 = require("../middleware/index.middleware");
const router = (0, express_1.Router)();
//Privadas
router.post("/newMarca", index_middleware_1.MiddleAuthRoute, marca_controller_1.newMarca);
//Publicas
router.get("/getAllMarcaPrincipal", marca_controller_1.getAllMarcaPrincipal);
exports.default = router;
//# sourceMappingURL=marca.route.js.map