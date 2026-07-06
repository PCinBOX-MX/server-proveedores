"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const categori_controller_1 = require("./../controllers/categori.controller");
const index_middleware_1 = require("../middleware/index.middleware");
const router = (0, express_1.Router)();
router.post("/newCategori", index_middleware_1.MiddleAuthRoute, categori_controller_1.newCategori);
router.get("/getAllCategori", categori_controller_1.getAllCategori);
router.get("/getAllCategoriPrincipal", categori_controller_1.getAllCategori);
exports.default = router;
//# sourceMappingURL=categori.route.js.map