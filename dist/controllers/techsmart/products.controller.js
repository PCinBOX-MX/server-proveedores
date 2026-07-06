"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getExistenciaProductsTechSmart = exports.getExistenciaProductTechSmart = exports.testTechSmartLogin = void 0;
const techsmart_service_1 = require("../../services/techsmart/techsmart.service");
const techsmart_response_1 = require("../../utils/techsmart.response");
const techsmart_logger_util_1 = require("../../utils/techsmart-logger.util");
const testTechSmartLogin = async (_req, res) => {
    try {
        (0, techsmart_logger_util_1.logTechSmartService)("controller.testTechSmartLogin", "in", {});
        const data = await (0, techsmart_service_1.testLogin)();
        (0, techsmart_logger_util_1.logTechSmartService)("controller.testTechSmartLogin", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.testTechSmartLogin = testTechSmartLogin;
const getExistenciaProductTechSmart = async (req, res) => {
    try {
        const { idProduct, idProductExt, sessionId } = req.body;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.getExistenciaProductTechSmart", "in", {
            idProduct,
            idProductExt,
        });
        const data = await (0, techsmart_service_1.consultarExistenciaProducto)({
            ...(idProduct ? { idProduct: Number(idProduct) } : {}),
            ...(idProductExt ? { idProductExt: String(idProductExt) } : {}),
            ...(sessionId ? { sessionId: String(sessionId) } : {}),
        });
        (0, techsmart_logger_util_1.logTechSmartService)("controller.getExistenciaProductTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.getExistenciaProductTechSmart = getExistenciaProductTechSmart;
const getExistenciaProductsTechSmart = async (req, res) => {
    try {
        const { idProducts, sessionId } = req.body;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.getExistenciaProductsTechSmart", "in", {
            idProducts,
        });
        const data = await (0, techsmart_service_1.consultarExistenciaMultiple)(Array.isArray(idProducts) ? idProducts.map(Number) : [], sessionId ? String(sessionId) : undefined);
        (0, techsmart_logger_util_1.logTechSmartService)("controller.getExistenciaProductsTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.getExistenciaProductsTechSmart = getExistenciaProductsTechSmart;
//# sourceMappingURL=products.controller.js.map