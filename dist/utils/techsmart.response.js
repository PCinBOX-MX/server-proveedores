"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleTechSmartError = handleTechSmartError;
const techsmart_service_1 = require("../services/techsmart/techsmart.service");
function handleTechSmartError(res, error) {
    if (error instanceof techsmart_service_1.TechSmartValidationError) {
        return res.status(400).json({ ok: false, message: error.message });
    }
    if (error instanceof techsmart_service_1.TechSmartWsError) {
        const status = error.code === "CONNECTION_ERROR" ? 503 : 502;
        return res.status(status).json({
            ok: false,
            message: error.message,
            code: error.code,
        });
    }
    const message = error instanceof Error ? error.message : "Error interno TechSmart";
    return res.status(500).json({ ok: false, message });
}
//# sourceMappingURL=techsmart.response.js.map