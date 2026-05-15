"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const users_controllers_1 = require("../controllers/users.controllers");
const router = (0, express_1.Router)();
router.get("/listUsers", users_controllers_1.getListUsers);
exports.default = router;
//# sourceMappingURL=users.route.js.map