"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getEstadoOrdenTechSmart = exports.guardarNumOrdenCompraOrdenTechSmart = exports.relacionarGuiaUnidadOrdenTechSmart = exports.facturarPedidoOrdenTechSmart = exports.relacionarGuiaOrdenTechSmart = exports.generarPedidoOrdenTechSmart = exports.previewPedidoOrdenTechSmart = exports.facturarPedidoTechSmart = exports.relacionarGuiaPedidoTechSmart = exports.generarPedidoTechSmart = exports.getDomiciliosEntregaTechSmart = void 0;
const techsmart_service_1 = require("../../services/techsmart/techsmart.service");
const techsmart_order_service_1 = require("../../services/techsmart/techsmart-order.service");
const techsmart_guides_service_1 = require("../../services/techsmart/techsmart-guides.service");
const techsmart_response_1 = require("../../utils/techsmart.response");
const techsmart_logger_util_1 = require("../../utils/techsmart-logger.util");
const getDomiciliosEntregaTechSmart = async (req, res) => {
    try {
        const { sessionId } = req.body;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.getDomiciliosEntregaTechSmart", "in", {
            sessionId,
        });
        const data = await (0, techsmart_service_1.obtenerDomiciliosEntrega)(sessionId ? String(sessionId) : undefined);
        (0, techsmart_logger_util_1.logTechSmartService)("controller.getDomiciliosEntregaTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.getDomiciliosEntregaTechSmart = getDomiciliosEntregaTechSmart;
const generarPedidoTechSmart = async (req, res) => {
    try {
        const { xmlPedido, pedido, idProducts, sessionId } = req.body;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.generarPedidoTechSmart", "in", {
            idProducts,
            hasXml: Boolean(xmlPedido),
        });
        const data = await (0, techsmart_service_1.crearPedido)({
            ...(xmlPedido ? { xmlPedido: String(xmlPedido) } : {}),
            ...(pedido ? { pedido } : {}),
            ...(Array.isArray(idProducts)
                ? { idProducts: idProducts.map(Number) }
                : {}),
            ...(sessionId ? { sessionId: String(sessionId) } : {}),
        });
        (0, techsmart_logger_util_1.logTechSmartService)("controller.generarPedidoTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.generarPedidoTechSmart = generarPedidoTechSmart;
const relacionarGuiaPedidoTechSmart = async (req, res) => {
    try {
        const { folioPedido, guiaPedido, archivoPdfGuiaBase64, nombrePaqueteria, sessionId, } = req.body;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.relacionarGuiaPedidoTechSmart", "in", {
            folioPedido,
            guiaPedido,
            nombrePaqueteria,
        });
        const data = await (0, techsmart_service_1.vincularGuiaPedido)({
            folioPedido: String(folioPedido),
            guiaPedido: String(guiaPedido),
            archivoPdfGuiaBase64: String(archivoPdfGuiaBase64),
            nombrePaqueteria: String(nombrePaqueteria),
            ...(sessionId ? { sessionId: String(sessionId) } : {}),
        });
        (0, techsmart_logger_util_1.logTechSmartService)("controller.relacionarGuiaPedidoTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.relacionarGuiaPedidoTechSmart = relacionarGuiaPedidoTechSmart;
const facturarPedidoTechSmart = async (req, res) => {
    try {
        const { folioPedido, sessionId } = req.body;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.facturarPedidoTechSmart", "in", {
            folioPedido,
        });
        const data = await (0, techsmart_service_1.consultarFacturaPedido)(String(folioPedido), sessionId ? String(sessionId) : undefined);
        (0, techsmart_logger_util_1.logTechSmartService)("controller.facturarPedidoTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.facturarPedidoTechSmart = facturarPedidoTechSmart;
const previewPedidoOrdenTechSmart = async (req, res) => {
    try {
        const { idOrder } = req.params;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.previewPedidoOrdenTechSmart", "in", {
            idOrder,
            body: req.body,
        });
        const data = await (0, techsmart_order_service_1.previewPedidoFromOrder)(Number(idOrder), req.body || {});
        (0, techsmart_logger_util_1.logTechSmartService)("controller.previewPedidoOrdenTechSmart", "out", {
            idOrder: data.idOrder,
            idProducts: data.idProducts,
        });
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.previewPedidoOrdenTechSmart = previewPedidoOrdenTechSmart;
const generarPedidoOrdenTechSmart = async (req, res) => {
    try {
        const { idOrder } = req.body;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.generarPedidoOrdenTechSmart", "in", {
            idOrder,
            body: req.body,
        });
        const data = await (0, techsmart_order_service_1.generarPedidoFromOrder)(Number(idOrder), req.body || {});
        (0, techsmart_logger_util_1.logTechSmartService)("controller.generarPedidoOrdenTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.generarPedidoOrdenTechSmart = generarPedidoOrdenTechSmart;
const relacionarGuiaOrdenTechSmart = async (req, res) => {
    try {
        const { idOrder, guiaPedido, nombrePaqueteria, sessionId } = req.body;
        const pdfFromFile = req.file
            ?.buffer?.toString("base64");
        const pdfFromBody = req.body.archivoPdfGuiaBase64;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.relacionarGuiaOrdenTechSmart", "in", {
            idOrder,
            guiaPedido,
            nombrePaqueteria,
        });
        const data = await (0, techsmart_order_service_1.relacionarGuiaFromOrder)({
            idOrder: Number(idOrder),
            archivoPdfGuiaBase64: String(pdfFromFile || pdfFromBody || ""),
            ...(guiaPedido ? { guiaPedido: String(guiaPedido) } : {}),
            ...(nombrePaqueteria
                ? { nombrePaqueteria: String(nombrePaqueteria) }
                : {}),
            ...(sessionId ? { sessionId: String(sessionId) } : {}),
        });
        (0, techsmart_logger_util_1.logTechSmartService)("controller.relacionarGuiaOrdenTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.relacionarGuiaOrdenTechSmart = relacionarGuiaOrdenTechSmart;
const facturarPedidoOrdenTechSmart = async (req, res) => {
    try {
        const { idOrder, sessionId } = req.body;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.facturarPedidoOrdenTechSmart", "in", {
            idOrder,
        });
        const data = await (0, techsmart_order_service_1.facturarPedidoFromOrder)(Number(idOrder), sessionId ? String(sessionId) : undefined);
        (0, techsmart_logger_util_1.logTechSmartService)("controller.facturarPedidoOrdenTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.facturarPedidoOrdenTechSmart = facturarPedidoOrdenTechSmart;
const relacionarGuiaUnidadOrdenTechSmart = async (req, res) => {
    try {
        const { idTechsmartGuide, guiaPedido, nombrePaqueteria, techsmartReference, sessionId, recipientName, } = req.body;
        const pdfFromFile = req.file
            ?.buffer?.toString("base64");
        const pdfFromBody = req.body.archivoPdfGuiaBase64;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.relacionarGuiaUnidadOrdenTechSmart", "in", {
            idTechsmartGuide,
            guiaPedido,
            nombrePaqueteria,
            techsmartReference,
        });
        const data = await (0, techsmart_guides_service_1.relacionarGuiaUnidad)({
            idTechsmartGuide: Number(idTechsmartGuide),
            ...(guiaPedido ? { guiaPedido: String(guiaPedido) } : {}),
            ...(nombrePaqueteria ? { nombrePaqueteria: String(nombrePaqueteria) } : {}),
            ...(techsmartReference
                ? { techsmartReference: String(techsmartReference) }
                : {}),
            ...(recipientName ? { recipientName: String(recipientName) } : {}),
            ...(pdfFromFile || pdfFromBody
                ? { archivoPdfGuiaBase64: String(pdfFromFile || pdfFromBody).replace(/^data:([A-Za-z-+/]+);base64,/, "") }
                : {}),
            ...(sessionId ? { sessionId: String(sessionId) } : {}),
        });
        const status = await (0, techsmart_order_service_1.getTechsmartOrderStatus)(Number(data.idOrder));
        (0, techsmart_logger_util_1.logTechSmartService)("controller.relacionarGuiaUnidadOrdenTechSmart", "out", data);
        return res.status(200).json({
            ok: true,
            data: {
                guide: data,
                techsmartOrder: status.techsmartOrder,
                guides: status.guides,
                guidesSummary: status.guidesSummary,
            },
        });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.relacionarGuiaUnidadOrdenTechSmart = relacionarGuiaUnidadOrdenTechSmart;
const guardarNumOrdenCompraOrdenTechSmart = async (req, res) => {
    try {
        const { idOrder, numOrdenCompra } = req.body;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.guardarNumOrdenCompraOrdenTechSmart", "in", {
            idOrder,
            numOrdenCompra,
        });
        const data = await (0, techsmart_order_service_1.saveNumOrdenCompraForOrder)(Number(idOrder), String(numOrdenCompra || ""));
        (0, techsmart_logger_util_1.logTechSmartService)("controller.guardarNumOrdenCompraOrdenTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.guardarNumOrdenCompraOrdenTechSmart = guardarNumOrdenCompraOrdenTechSmart;
const getEstadoOrdenTechSmart = async (req, res) => {
    try {
        const { idOrder } = req.params;
        (0, techsmart_logger_util_1.logTechSmartService)("controller.getEstadoOrdenTechSmart", "in", { idOrder });
        const data = await (0, techsmart_order_service_1.getTechsmartOrderStatus)(Number(idOrder));
        (0, techsmart_logger_util_1.logTechSmartService)("controller.getEstadoOrdenTechSmart", "out", data);
        return res.status(200).json({ ok: true, data });
    }
    catch (error) {
        return (0, techsmart_response_1.handleTechSmartError)(res, error);
    }
};
exports.getEstadoOrdenTechSmart = getEstadoOrdenTechSmart;
//# sourceMappingURL=orders.controller.js.map