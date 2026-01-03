"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const categori_controller_1 = require("./../controllers/categori.controller");
const index_middleware_1 = require("../middleware/index.middleware");
const router = (0, express_1.Router)();
//Privadas
router.post("/newCategori", index_middleware_1.MiddleAuthRoute, categori_controller_1.newCategori);
router.get("/getAllCategoriPrincipal", index_middleware_1.MiddleAuthRoute, categori_controller_1.getAllCategoriPrincipal);
exports.default = router;
//# sourceMappingURL=categori.route.js.map