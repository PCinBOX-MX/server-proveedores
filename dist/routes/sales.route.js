"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const sales_controller_1 = require("./../controllers/sales.controller");
const router = (0, express_1.Router)();
router.get("/getAllSales", sales_controller_1.getAllSales);
exports.default = router;
//# sourceMappingURL=sales.route.js.map