"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const marca_controller_1 = require("./../controllers/marca.controller");
const router = (0, express_1.Router)();
router.post("/newMarca", marca_controller_1.newMarca);
router.get("/getAllMarcaPrincipal", marca_controller_1.getAllMarcaPrincipal);
exports.default = router;
//# sourceMappingURL=marca.route.js.map