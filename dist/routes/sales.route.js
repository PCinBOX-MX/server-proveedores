"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const sales_controller_1 = require("./../controllers/sales.controller");
const index_middleware_1 = require("./../middleware/index.middleware");
const router = (0, express_1.Router)();
router.get("/getAllSales", index_middleware_1.MiddleAuthRoute, sales_controller_1.getAllSales);
router.get("/getAllSalesInvitados", index_middleware_1.MiddleAuthRoute, sales_controller_1.getAllSalesInvitados);
exports.default = router;
//# sourceMappingURL=sales.route.js.map