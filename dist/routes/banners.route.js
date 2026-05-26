"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const multer_1 = __importDefault(require("multer"));
const express_1 = require("express");
const banners_controller_1 = require("../controllers/banners.controller");
const index_middleware_1 = require("../middleware/index.middleware");
const router = (0, express_1.Router)();
const storage = multer_1.default.memoryStorage();
const upload = (0, multer_1.default)({ storage });
router.post("/updateBanners", index_middleware_1.MiddleAuthRoute, upload.array("files", 5), banners_controller_1.updateBanners);
router.post("/updateCategoryBanner", index_middleware_1.MiddleAuthRoute, upload.single("file"), banners_controller_1.updateCategoryBanner);
exports.default = router;
//# sourceMappingURL=banners.route.js.map