"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const index_middleware_1 = require("../../middleware/index.middleware");
const orders_controller_1 = require("../../controllers/techsmart/orders.controller");
const router = (0, express_1.Router)();
const upload = (0, multer_1.default)({ storage: multer_1.default.memoryStorage() });
router.post("/getDomiciliosEntregaTechSmart", index_middleware_1.MiddleAuthRoute, orders_controller_1.getDomiciliosEntregaTechSmart);
router.post("/generarPedidoTechSmart", index_middleware_1.MiddleAuthRoute, orders_controller_1.generarPedidoTechSmart);
router.post("/relacionarGuiaPedidoTechSmart", index_middleware_1.MiddleAuthRoute, orders_controller_1.relacionarGuiaPedidoTechSmart);
router.post("/facturarPedidoTechSmart", index_middleware_1.MiddleAuthRoute, orders_controller_1.facturarPedidoTechSmart);
router.post("/guardarNumOrdenCompraOrdenTechSmart", index_middleware_1.MiddleAuthRoute, orders_controller_1.guardarNumOrdenCompraOrdenTechSmart);
router.post("/generarPedidoOrdenTechSmart", index_middleware_1.MiddleAuthRoute, orders_controller_1.generarPedidoOrdenTechSmart);
router.post("/previewPedidoOrdenTechSmart/:idOrder", index_middleware_1.MiddleAuthRoute, orders_controller_1.previewPedidoOrdenTechSmart);
router.get("/getEstadoOrdenTechSmart/:idOrder", index_middleware_1.MiddleAuthRoute, orders_controller_1.getEstadoOrdenTechSmart);
router.post("/relacionarGuiaOrdenTechSmart", index_middleware_1.MiddleAuthRoute, upload.single("pdfGuia"), orders_controller_1.relacionarGuiaOrdenTechSmart);
router.post("/relacionarGuiaUnidadOrdenTechSmart", index_middleware_1.MiddleAuthRoute, upload.single("pdfGuia"), orders_controller_1.relacionarGuiaUnidadOrdenTechSmart);
router.post("/facturarPedidoOrdenTechSmart", index_middleware_1.MiddleAuthRoute, orders_controller_1.facturarPedidoOrdenTechSmart);
exports.default = router;
//# sourceMappingURL=orders.route.js.map