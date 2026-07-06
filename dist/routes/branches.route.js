"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const branches_controller_1 = require("../controllers/branches.controller");
const router = (0, express_1.Router)();
router.get("/getBranchesByProvider/:providerId", branches_controller_1.getBranchesByProvider);
exports.default = router;
//# sourceMappingURL=branches.route.js.map