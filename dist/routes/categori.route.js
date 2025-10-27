"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const categori_controller_1 = require("./../controllers/categori.controller");
const router = (0, express_1.Router)();
router.post("/newCategori", categori_controller_1.newCategori);
router.get("/getAllCategoriPrincipal", categori_controller_1.getAllCategoriPrincipal);
exports.default = router;
//# sourceMappingURL=categori.route.js.map